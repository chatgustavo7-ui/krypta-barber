const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHmac}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');

// Executa as funções reais com banco/transporte substituídos, sem Next server
// nem chamadas financeiras. A separação real no Postgres tem teste RLS próprio.
function load(relative, mocks={}) {
  const source=fs.readFileSync(path.join(__dirname,'../src',relative),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  const localRequire=name=>{
    if(Object.hasOwn(mocks,name))return mocks[name];
    if(['node:crypto','zod'].includes(name))return require(name);
    if(name==='server-only')return {};
    throw Error('Dependência sem dublê: '+name);
  };
  vm.runInNewContext(js,{exports,require:localRequire,process,Buffer,URL,URLSearchParams,Date,console});
  return exports;
}

function fixture() {
  const state={charge:{id:'charge-1',tenantId:'tenant-1',appointmentId:'visit-1',kind:'FULL',
    amountCents:5000,refundedCents:0,receiptIncluded:false,status:'PENDING',providerId:'mp-1',expiresAt:new Date(Date.now()-1000),paidAt:null},
    appointment:{id:'visit-1',status:'SCHEDULED',professionalId:'professional-1'},payments:new Map()};
  const tx={
    charge:{findUnique:async()=>({...state.charge}),findUniqueOrThrow:async()=>({...state.charge}),findMany:async()=>[],aggregate:async()=>({_sum:{amountCents:null}}),
      update:async({data})=>Object.assign(state.charge,data),
      updateMany:async({where,data})=>{
        if(where.kind&&where.kind!==state.charge.kind)return {count:0};
        if(typeof where.status==='string'&&where.status!==state.charge.status)return {count:0};
        if(where.status?.not===state.charge.status)return {count:0};
        Object.assign(state.charge,data);return {count:1};
      }},
    appointment:{findUnique:async()=>({...state.appointment}),update:async({data})=>Object.assign(state.appointment,data)},
    paymentAccount:{findUnique:async()=>({providerUserId:'collector-1',liveMode:false})},
    payment:{findUnique:async({where})=>state.payments.get(where.appointmentId)??null,update:async({where,data})=>state.payments.set(where.appointmentId,{...state.payments.get(where.appointmentId),...data}),create:async({data})=>{
      assert.equal(state.payments.has(data.appointmentId),false);
      state.payments.set(data.appointmentId,data);
    }}
  };
  const mocks={
    'next/cache':{revalidatePath:()=>{}},
    '@krypta-barber/db':{prisma:{},withTenant:async(id,fn)=>{assert.equal(id,'tenant-1');return fn(tx);}},
    '@/lib/availability':{lockProfessional:async()=>{}},
    '@/lib/mercadopago-marketplace':{getPixPayment:async()=>({id:'mp-1',external_reference:'charge-1',transaction_amount:50,currency_id:'BRL',collector_id:'collector-1',live_mode:false,status:'pending'}),mapChargeStatus:()=> 'PENDING'}
  };
  return {state,api:load('lib/appointment-payments.ts',mocks)};
}

test('assinatura inválida e ausência de segredo não autorizam webhook',()=>{
  const api=load('lib/mercadopago.ts');
  const prior=process.env.MERCADOPAGO_WEBHOOK_SECRET;
  try{
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    assert.equal(api.verifyWebhookSignature({signatureHeader:'ts=1,v1=invalid',dataId:'10',requestId:'req'}),false);
    process.env.MERCADOPAGO_WEBHOOK_SECRET='isolated-test-key';
    assert.equal(api.verifyWebhookSignature({signatureHeader:'ts=1,v1=invalid',dataId:'10',requestId:'req'}),false);
  }finally{if(prior===undefined)delete process.env.MERCADOPAGO_WEBHOOK_SECRET;else process.env.MERCADOPAGO_WEBHOOK_SECRET=prior;}
});

test('assinatura valida somente o identificador autenticado',()=>{
  const api=load('lib/mercadopago.ts');
  const prior=process.env.MERCADOPAGO_WEBHOOK_SECRET;
  try{
    process.env.MERCADOPAGO_WEBHOOK_SECRET='isolated-test-key';
    const hash=createHmac('sha256','isolated-test-key').update('id:10;request-id:req;ts:1;').digest('hex');
    const params={signatureHeader:`ts=1,v1=${hash}`,dataId:'10',requestId:'req'};
    assert.equal(api.verifyWebhookSignature(params),true);
    assert.equal(api.verifyWebhookSignature({...params,dataId:'11'}),false);
  }finally{if(prior===undefined)delete process.env.MERCADOPAGO_WEBHOOK_SECRET;else process.env.MERCADOPAGO_WEBHOOK_SECRET=prior;}
});

test('Pix expirado libera o atendimento ainda agendado',async()=>{
  const {state,api}=fixture();
  state.charge.kind='DEPOSIT';
  assert.equal((await api.refreshChargeStatus('tenant-1','charge-1')).status,'EXPIRED');
  assert.equal(state.charge.status,'EXPIRED');
  assert.equal(state.appointment.status,'CANCELLED');
});

test('pagamento confirma atendimento e gera uma comanda',async()=>{
  const {state,api}=fixture();
  await api.settleCharge('tenant-1','charge-1','PAID');
  assert.equal(state.appointment.status,'CONFIRMED');
  assert.equal(state.payments.size,1);
  assert.equal(state.payments.get('visit-1').amountCents,5000);
});

test('notificação paga repetida não reabre atendimento concluído',async()=>{
  const {state,api}=fixture();
  await api.settleCharge('tenant-1','charge-1','PAID');
  const paidAt=state.charge.paidAt;
  state.appointment.status='COMPLETED';
  await api.settleCharge('tenant-1','charge-1','PAID');
  assert.equal(state.appointment.status,'COMPLETED');
  assert.equal(state.charge.paidAt,paidAt);
  assert.equal(state.payments.size,1);
});
