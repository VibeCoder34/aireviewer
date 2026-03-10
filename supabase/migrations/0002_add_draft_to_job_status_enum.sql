-- Ensure job_status enum supports the Draft value used in the app
alter type job_status
add value if not exists 'Draft';

