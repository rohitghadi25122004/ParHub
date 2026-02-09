const Service = require('node-windows').Service;
const path = require('path');

// Create a new service object
const svc = new Service({
    name: 'ParHub_LAN_Service',
    description: 'ParHub LAN Office Hub - File sharing and chat server.',
    script: path.join(__dirname, 'server.js'),
    env: [
        {
            name: "NODE_ENV",
            value: "production"
        }
    ]
});

// Listen for the "install" event, which indicates the
// process is available as a service.
svc.on('install', function () {
    console.log('ParHub Service installation complete.');
    console.log('Starting service...');
    svc.start();
});

// Listen for the "alreadyinstalled" event
svc.on('alreadyinstalled', function () {
    console.log('ParHub Service is already installed.');
});

// Listen for start
svc.on('start', function () {
    console.log('ParHub Service started successfully.');
    console.log('The app is now running in the background.');
});

// Install the service
console.log('Installing ParHub as a Windows Service...');
svc.install();
