const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://terbobwcqmbhlxlaunlw.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlcmJvYndjcW1iaGx4bGF1bmx3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcxMDQwMzcsImV4cCI6MjA5MjY4MDAzN30.YLpzBrJzeyjYhR91jXWG7eP2b3_B8-sJTlh7MIt6n0I';

const supabase = createClient(supabaseUrl, supabaseKey);

module.exports = supabase;