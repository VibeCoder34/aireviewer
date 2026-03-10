-- Ensure job_status enum supports the Archived value used in the app
alter type job_status
add value if not exists 'Archived';

