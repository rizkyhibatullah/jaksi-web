SELECT 'CREATE DATABASE pilahin_jakarta'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'pilahin_jakarta')\gexec
