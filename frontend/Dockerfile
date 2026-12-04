# Development & Containerized Environment for SIEM Frontend
FROM node:20-alpine

WORKDIR /app

# Install dependencies based on package manifest
COPY package*.json ./
RUN npm install

# Copy application source code
COPY . .

# Public backend API base URL for Vite production builds (non-secret)
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL}

# Expose Vite development server port
EXPOSE 5173

# Start development server binding to 0.0.0.0 for external network reachability
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
