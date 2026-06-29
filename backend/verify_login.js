const axios = require('axios');

async function testLogin() {
  const baseUrl = 'http://localhost:5000/api';
  const email = 'test@example.com';
  
  try {
    console.log('--- Testing /api/auth/login ---');
    const loginRes = await axios.post(`${baseUrl}/auth/login`, { email });
    console.log('Login Success:', loginRes.data);
    const token = loginRes.data.token;

    console.log('\n--- Testing /api/vault GET ---');
    const vaultRes = await axios.get(`${baseUrl}/vault`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Vault GET Success:', vaultRes.data);

    process.exit(0);
  } catch (error) {
    console.error('Login Test Failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

testLogin();
