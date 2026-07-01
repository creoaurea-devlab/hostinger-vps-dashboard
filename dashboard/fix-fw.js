const Config = require('./src/core/Config');
const ApiClient = require('./src/core/ApiClient');

async function run() {
  try {
    const config = Config.load();
    const api = new ApiClient(config);
    
    console.log('Fetching firewall 250689 rules...');
    const result = await api.get('/api/vps/v1/firewall/250689');
    
    if (result.error) {
      console.error('Error:', result.message, result.details);
      return;
    }
    
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Crash:', err);
  }
}

run();
