// U'Qube Supabase Configuration
const SUPABASE_URL = 'https://cbjbwzwgembwimagmgdq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_UNsde0jXxzNjgikyUNRhNg_gVoBGggX';

// Initialize Supabase client with proper config
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

// Sign Up Function
async function createAccount() {
  const name = document.getElementById('signupName').value;
  const email = document.getElementById('signupEmail').value;
  const password = document.getElementById('signupPassword').value;
  const passwordConfirm = document.getElementById('signupPasswordConfirm').value;
  const address = document.getElementById('signupAddress').value;
  const phone = document.getElementById('signupPhone').value;

  if (!name || !email || !password || !address) {
    alert('Please fill in all required fields');
    return;
  }

  if (password !== passwordConfirm) {
    alert('Passwords do not match');
    return;
  }

  if (password.length < 6) {
    alert('Password must be at least 6 characters');
    return;
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email: email,
      password: password,
      options: {
        data: {
          full_name: name,
          phone: phone,
          address: address
        }
      }
    });

    if (error) throw error;

    alert('Account created successfully!');
    window.location.href = '/dashboard-empty.html';  // FIXED: Go to empty dashboard

  } catch (error) {
    console.error('Signup error:', error);
    alert('Error creating account: ' + error.message);
  }
}

// Login Function
async function loginUser() {
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    alert('Please enter email and password');
    return;
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) throw error;
    window.location.href = '/dashboard-empty.html';  // FIXED: Check for groups on dashboard

  } catch (error) {
    console.error('Login error:', error);
    alert('Error signing in: ' + error.message);
  }
}

// Logout Function
async function logout() {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    window.location.href = '/index.html';
  } catch (error) {
    console.error('Logout error:', error);
    alert('Error logging out: ' + error.message);
  }
}

// Get current user - NO REDIRECT
async function getCurrentUser() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    return null;
  }
  return session.user;
}

// Get user profile
async function getUserProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('Error fetching profile:', error);
    return null;
  }

  return data;
}