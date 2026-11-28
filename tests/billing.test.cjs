const {test}=require('node:test'),assert=require('node:assert/strict');
const billing=require('../fast_track/v06/billing-0639.js');
// Synthetic rates only. The real commercial table stays in the private XLSM.
const profile={schema:1,id:'synthetic',mode:'fixed-by-assessed-loss',insurer:'SOMPO',effectiveFrom:'2025-11-28',bands:[{upToCents:1000000,feeCents:12300},{upToCents:20000000,feeCents:45600}]};
const state={fields:{insurer:'SOMPO SEGUROS S/A',noticeDate:'2026-11-18',claimantName:'Pessoa Teste',insured:'Empresa Teste',policyNumber:'TEST-001',insurerClaim:'TEST-002'},damages:[{}]};
const calc=value=>({totalClaimed:value,totalAssessed:value,deductible:3000,net:Math.max(0,value-3000),pending:[]});
test('Fixed fees use assessed loss, with inclusive boundaries and no time multiplier',()=>{
 for(const [value,fee] of [[0.01,123],[9999.99,123],[10000,123],[10000.01,456],[199999.99,456],[200000,456],[200000.01,null]])assert.equal(billing.calculate(state,profile,calc(value)).fee,fee);
 const c={...calc(8000),totalClaimed:50000,net:5000};assert.equal(billing.calculate({...state,hours:99},profile,c).fee,123);
});
test('Zero, missing, incomplete, wrong insurer and earlier activation remain pending',()=>{
 for(const value of [0,null,NaN,-1])assert.equal(billing.calculate(state,profile,calc(value)).fee,null);
 assert.equal(billing.calculate(state,profile,{...calc(100),pending:['missing']}).fee,null);
 for(const fields of [{insurer:'Outra Seguradora'},{noticeDate:''},{noticeDate:'2025-11-27'}])assert.equal(billing.calculate({...state,fields:{...state.fields,...fields}},profile,calc(100)).fee,null);
 assert.equal(billing.calculate({...state,fields:{...state.fields,noticeDate:'2025-11-28'}},profile,calc(100)).fee,123);
});
test('Excel formulas use fixed loss brackets, not hours, and stop at supported amount',()=>{
 const f=billing.feeFormula(profile);assert.match(f,/H26<=10000,123/);assert.match(f,/H26<=200000,456/);assert.doesNotMatch(f,/221|Timesheet|MIN\(/);assert.equal(billing.feeFormula(profile,false),'"A definir"');
});
test('Reject incompatible templates and incomplete case exports',()=>{
 for(const p of [{...profile,mode:'hourly'},{...profile,bands:[]},{...profile,bands:[{upToCents:1,feeCents:3}]},{...profile,bands:[{upToCents:20000000,feeCents:-1}]}])assert.throws(()=>billing.validateProfile(p));
 billing.validateCase(state,calc(100));assert.throws(()=>billing.validateCase({...state,damages:[]},calc(100)));assert.throws(()=>billing.validateCase({...state,fields:{}},calc(100)));assert.throws(()=>billing.validateCase(state,{...calc(100),pending:['missing']}));
});
