import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import {connectDatabase,closeDatabase} from '../../src/config/database.js';
import {seedDatabase} from '../../src/shared/seeds/treandythread.seed.js';
import {run} from '../../src/migrations/runner.js';
import {up as ensureDesignContent} from '../../src/migrations/steps/002-home-content.js';
import {app} from '../../src/app.js';
import {Order,User,Setting} from '../../src/models.js';
let connection,user;const admin=request.agent(app);
before(async()=>{connection=await connectDatabase({test:true});await seedDatabase();await run(connection);user=await User.findOne({email:'sagar@example.com'});assert.equal((await admin.post('/api/auth/login').send({email:'admin@noore.local',password:'NooreStudio!2026'})).status,200)},{timeout:120000});
after(closeDatabase);
async function pending(provider){return Order.create({number:'HOOK-'+crypto.randomUUID(),requestId:crypto.randomUUID(),user:user._id,address:user.addresses[0],items:[],subtotal:2499,discount:0,shipping:0,total:2499,status:'Processing',paymentStatus:'pending',paymentMethod:provider,payment:{provider,gatewayOrderId:'gateway-'+crypto.randomUUID()}})}
test('Razorpay webhooks reject forged/wrong-amount events and apply signed capture once',async()=>{
 await admin.put('/api/admin/integrations').send({razorpayWebhookSecret:'isolated-webhook-secret'});const order=await pending('razorpay');
 const event=amount=>JSON.stringify({event:'payment.captured',payload:{payment:{entity:{id:'pay_webhook',order_id:order.payment.gatewayOrderId,amount,currency:'INR'}}}});
 const send=async(body,signature)=>request(app).post('/api/webhooks/razorpay').set('Content-Type','application/json').set('x-razorpay-signature',signature).send(body);
 const signature=body=>crypto.createHmac('sha256','isolated-webhook-secret').update(body).digest('hex');
 assert.equal((await send(event(249900),'0'.repeat(64))).status,400);assert.equal((await send(event(1),signature(event(1)))).status,400);assert.equal((await Order.findById(order._id)).paymentStatus,'pending');
 const body=event(249900);assert.equal((await send(body,signature(body))).status,200);assert.equal((await send(body,signature(body))).status,200);const saved=await Order.findById(order._id);assert.equal(saved.paymentStatus,'paid');assert.equal(saved.timeline.filter(t=>t.status==='Payment received').length,1);
});
test('Stripe asynchronous checkout confirmation validates signature and applies once',async()=>{
 await admin.put('/api/admin/integrations').send({stripeWebhookSecret:'isolated-stripe-secret'});const order=await pending('stripe');const body=JSON.stringify({type:'checkout.session.async_payment_succeeded',data:{object:{payment_status:'paid',metadata:{orderId:String(order._id)},payment_intent:'pi_async',amount_total:249900,currency:'inr'}}});const timestamp=String(Math.floor(Date.now()/1000)),sig=crypto.createHmac('sha256','isolated-stripe-secret').update(timestamp+'.'+body).digest('hex');const send=signature=>request(app).post('/api/webhooks/stripe').set('Content-Type','application/json').set('stripe-signature',signature).send(body);
 assert.equal((await send('t='+timestamp+',v1='+'0'.repeat(64))).status,400);assert.equal((await send('t='+timestamp+',v1='+sig)).status,200);assert.equal((await send('t='+timestamp+',v1='+sig)).status,200);const saved=await Order.findById(order._id);assert.equal(saved.paymentStatus,'paid');assert.equal(saved.timeline.filter(t=>t.status==='Payment received').length,1);
});
test('Home design content persists through admin settings and rejects unsafe navigation',async()=>{
 const site=(await admin.get('/api/admin/settings')).body.site;assert.equal(site.storefront.styleCategories.length,3);assert.equal(site.storefront.occasions.length,6);
 const edited=structuredClone(site);edited.storefront.styleCategories[0].title='Managed co-ord edit';assert.equal((await admin.put('/api/admin/settings').send(edited)).status,200);assert.equal((await request(app).get('/api/site')).body.storefront.styleCategories[0].title,'Managed co-ord edit');
 edited.storefront.occasions[0].to='//outside.example';assert.equal((await admin.put('/api/admin/settings').send(edited)).status,400);
});
test('Home content migration preserves deliberately empty merchant sections',async()=>{
 await Setting.updateOne({key:'site'},{$set:{'value.storefront.styleCategories':[]}});await ensureDesignContent({db:connection.db,update:(name,filter,update)=>connection.db.collection(name).updateOne(filter,update)});assert.deepEqual((await Setting.findOne({key:'site'})).value.storefront.styleCategories,[]);
});
