#!/bin/bash 

mkdir monitoring-server
cd monitoring-server
git init
git remote add origin https://lm.tcctech.us/peerapat.su/API_Monitor.git
git checkout -b client 
git pull origin client

cd client/
npm install
cd ..


cd server/
npm install
cd ../..

mkdir backend-services
cd backend-services
git init
git remote add origin https://lm.tcctech.us/peerapat.su/API_Monitor.git
git checkout -b centralbe 
git pull origin centralbe 

cd backend/
npm install
cd ..

cd pw/
npm install
cd ..
