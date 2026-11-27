import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {app} from '../../src/app.js';
import {isAllowedOrigin} from '../../src/config/cors.js';

test('local frontend and served app accept loopback aliases only on expected ports',()=>{
  const options={clientUrl:'http://127.0.0.1:5174',port:4000,productionMode:false};
  for(const origin of ['http://127.0.0.1:5174','http://localhost:5174','http://localhost:4000','http://[::1]:5174'])assert.equal(isAllowedOrigin(origin,options),true,origin);
  for(const origin of ['http://evil.example:5174','http://localhost.evil.example:5174','http://localhost:9999','null','http://localhost:5174/path','http://user@localhost:5174'])assert.equal(isAllowedOrigin(origin,options),false,origin);
});
test('production accepts only the configured client origin',()=>{
  const options={clientUrl:'https://shop.example',port:4000,productionMode:true};
  assert.equal(isAllowedOrigin('https://shop.example',options),true);
  for(const origin of ['http://localhost:5174','http://127.0.0.1:4000','https://evil.example'])assert.equal(isAllowedOrigin(origin,options),false);
});
test('CORS preflight and write protection use the same local origin policy',async()=>{
  for(const origin of ['http://localhost:5174','http://127.0.0.1:5174','http://localhost:4000']){
    const preflight=await request(app).options('/api/auth/login').set('Origin',origin).set('Access-Control-Request-Method','POST');
    assert.equal(preflight.headers['access-control-allow-origin'],origin);
    assert.equal(preflight.headers['access-control-allow-credentials'],'true');
    const write=await request(app).post('/api/not-a-route').set('Origin',origin);
    assert.equal(write.status,404);
  }
  const denied=await request(app).post('/api/auth/login').set('Origin','https://evil.example').send({});
  assert.equal(denied.status,403);
  assert.equal(denied.headers['access-control-allow-origin'],undefined);
});
