FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies (needed for migrations)
RUN npm install

# Copy application code
COPY . .

# Copy public directory explicitly
COPY public /app/public

# Generate Prisma client (ignore failure if schema missing)
RUN npx prisma generate || true

# Create uploads directory
RUN mkdir -p /app/uploads/merchants

# Expose port
EXPOSE 3000

# Run migrations and start server
CMD ["sh", "-c", "sleep 5 && npm run migrate && npm start"]

