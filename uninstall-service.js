const Service = require('node-windows').Service;
const path = require('path');

// Create a new service object
const svc = new Service({
    name: 'ParHub_LAN_Service',
    script: path.join(__dirname, 'server.js')
});

// Listen for the "uninstall" event
svc.on('uninstall', function () {
    console.log('ParHub Service uninstalled successfully.');
    console.log('The service exists no more.');
});

// Uninstall the service
console.log('Uninstalling ParHub Service...');
svc.uninstall();
