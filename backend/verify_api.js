const axios = require('axios');

async function testApi() {
  const baseUrl = 'http://localhost:5000/api';
  
  try {
    console.log('--- Testing /api/auth/register ---');
    const registerRes = await axios.post(`${baseUrl}/auth/register`, {
      email: 'test@example.com',
      salt: 'mock_salt',
      encrypted_vault: 'mock_vault_blob',
      encrypted_DEK: 'mock_encrypted_dek'
    });
    console.log('Register Success:', registerRes.data);
    const token = registerRes.data.token;

    console.log('\n--- Testing /api/auth/login ---');
    const loginRes = await axios.post(`${baseUrl}/auth/login`, {
      email: 'test@example.com'
    });
    console.log('Login Success (Returning salt/keys):', loginRes.data);

    console.log('\n--- Testing /api/vault GET ---');
    const vaultRes = await axios.get(`${baseUrl}/vault`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Vault GET Success:', vaultRes.data);

    console.log('\n--- Testing /api/vault PUT ---');
    const updateRes = await axios.put(`${baseUrl}/vault`, {
      encrypted_vault: 'updated_mock_vault_blob'
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Vault PUT Success:', updateRes.data);

    process.exit(0);
  } catch (error) {
    console.error('API Test Failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

testApi();
