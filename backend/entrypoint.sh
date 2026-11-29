#!/bin/sh
set -e

echo "Running database migrations..."
npx sequelize-cli db:migrate --env development

echo "Starting server..."
exec node dist/main
