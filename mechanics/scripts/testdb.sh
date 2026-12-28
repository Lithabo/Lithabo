#!/bin/sh
# Makes an empty local database for tests. Never point this at the live one.
set -e
su postgres -c "psql -qc 'DROP DATABASE IF EXISTS mechanic_test WITH (FORCE)'"
su postgres -c "psql -qc \"DO \\\$\\\$ BEGIN CREATE ROLE mechanic_app LOGIN PASSWORD 'test'; EXCEPTION WHEN duplicate_object THEN NULL; END \\\$\\\$\""
su postgres -c "psql -qc 'CREATE DATABASE mechanic_test'"
for f in db/*.sql; do su postgres -c "psql -q -v ON_ERROR_STOP=1 mechanic_test" < "$f"; done
