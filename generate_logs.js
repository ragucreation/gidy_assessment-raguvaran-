const fs = require('fs');
const path = require('path');
const http = require('http');

// Config
const RECORD_COUNT = 10000;
const OUTPUT_FILE = path.join(__dirname, 'sample_logs.json');
const BACKEND_URL = 'http://localhost:5000/api/logs/bulk';

const actors = [
  'priya.nair@company.com', 
  'john.doe@company.com', 
  'admin@company.com', 
  'robot.worker@company.com', 
  'alice.smith@company.com', 
  'security.scanner@company.com',
  'ops.agent@company.com',
  'developer.lead@company.com',
  'audit.bot@company.com'
];
const roles = ['Developer', 'Admin', 'User', 'System', 'Audit', 'Ops'];
const actions = ['Login', 'Logout', 'CreateResource', 'DeleteResource', 'UpdateResource', 'AccessDenied', 'ReadResource', 'ResetPassword', 'ExportData'];
const resources = ['/api/v1/users', '/api/v1/payment', '/api/v1/settings', '/api/v1/auth', '/api/v1/admin', '/api/v1/logs', '/db/prod-customer', '/s3/user-assets', '/config/server-env'];
const resourceTypes = ['API_ENDPOINT', 'DATABASE', 'CONFIG_FILE', 'USER_ACCOUNT', 'S3_BUCKET'];
const regions = ['us-east-1', 'eu-west-1', 'ap-south-1', 'us-west-2', 'sa-east-1', 'ca-central-1'];
const severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const statuses = ['Unresolved', 'Resolved', 'InProgress'];

function generateLogs(count) {
  console.log(`Generating ${count} randomized log entries...`);
  const logs = [];
  
  for (let i = 0; i < count; i++) {
    const severityRand = Math.random();
    let severity = 'LOW';
    if (severityRand > 0.95) severity = 'CRITICAL';
    else if (severityRand > 0.85) severity = 'HIGH';
    else if (severityRand > 0.5) severity = 'MEDIUM';

    const statusRand = Math.random();
    let status = 'Resolved';
    if (statusRand > 0.8) status = 'Unresolved';
    else if (statusRand > 0.6) status = 'InProgress';

    const ip = `192.168.1.${Math.floor(Math.random() * 254) + 1}`;
    
    // Distribute timestamps over the last 14 days
    const timestamp = new Date();
    timestamp.setMinutes(timestamp.getMinutes() - Math.floor(Math.random() * 20160)); // 14 days in minutes

    logs.push({
      actor: actors[Math.floor(Math.random() * actors.length)],
      role: roles[Math.floor(Math.random() * roles.length)],
      action: actions[Math.floor(Math.random() * actions.length)],
      resource: resources[Math.floor(Math.random() * resources.length)],
      resourceType: resourceTypes[Math.floor(Math.random() * resourceTypes.length)],
      ipAddress: ip,
      region: regions[Math.floor(Math.random() * regions.length)],
      severity,
      status,
      timestamp: timestamp.toISOString()
    });
  }
  return logs;
}

// Generate the logs
const logs = generateLogs(RECORD_COUNT);

// Write to local JSON file
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(logs, null, 2), 'utf-8');
console.log(`\nSuccessfully wrote ${RECORD_COUNT} logs to: ${OUTPUT_FILE}`);

// Check if user requested to auto-POST to backend
const shouldPost = process.argv.includes('--post');

if (shouldPost) {
  console.log(`Posting logs to ${BACKEND_URL}...`);
  const payload = JSON.stringify(logs);
  
  const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/logs/bulk',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };

  const req = http.request(options, (res) => {
    let body = '';
    res.on('data', (chunk) => body += chunk);
    res.on('end', () => {
      console.log(`Response Code: ${res.statusCode}`);
      try {
        const responseData = JSON.parse(body);
        console.log('Upload Result Summary:', JSON.stringify(responseData.summary, null, 2));
      } catch (e) {
        console.log('Failed to parse response body:', body);
      }
    });
  });

  req.on('error', (err) => {
    console.error('Error uploading logs directly to backend:', err.message);
    console.log('Tip: Ensure the Express server is running on port 5000 first by running "npm run dev" in the backend folder.');
  });

  req.write(payload);
  req.end();
} else {
  console.log('\nTo generate and upload directly to backend in one command, run:');
  console.log('node generate_logs.js --post');
}
