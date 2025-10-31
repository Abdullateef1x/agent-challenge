# syntax=docker/dockerfile:1

# ---------------------------
# Build stage
# ---------------------------
FROM node:lts AS build

# Enable corepack for pnpm
RUN corepack enable

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

# Set working directory
WORKDIR /app

# Copy package files first and install dependencies
COPY pnpm-lock.yaml package.json ./
RUN pnpm install --frozen-lockfile

# Copy the rest of the app
COPY . .

# Build Next.js UI and Mastra agent
RUN pnpm build

# ---------------------------
# Runtime stage
# ---------------------------
FROM node:lts AS runtime

# Enable corepack for pnpm in runtime
RUN corepack enable

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

WORKDIR /app

# Copy build artifacts from build stage
COPY --from=build /app ./

# Set environment variables for production
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV MASTRA_PORT=4111

# Expose UI and Mastra agent ports
EXPOSE 3000
EXPOSE 4111

# Start both Mastra agent and Next.js UI
CMD ["sh", "-c", "pnpm start:agent & pnpm start:ui"]
