<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# Copilot Instructions for Advanced Authentication System

## Project Overview
This is an advanced NestJS authentication system with single device and multi-device login support, featuring:
- JWT token authentication with Redis session management
- Device tracking and session management
- Prisma ORM with PostgreSQL database
- TypeScript for type safety

## Code Style Preferences
- Use TypeScript with strict type checking
- Follow NestJS best practices and design patterns
- Use Prisma for all database operations
- Implement proper error handling with custom exceptions
- Use async/await for asynchronous operations
- Follow clean code principles

## Architecture Guidelines
- Modular architecture with feature-based modules
- Service layer for business logic
- Controller layer for HTTP request handling
- Guard-based authentication and authorization
- DTO classes for request/response validation
- Entity classes for type-safe data models

## Security Considerations
- Never log sensitive information (passwords, tokens)
- Use bcrypt for password hashing
- Implement proper session validation
- Use environment variables for configuration
- Validate all inputs using class-validator
- Implement rate limiting considerations

## Database Patterns
- Use Prisma for type-safe database queries
- Implement proper relations between models
- Use transactions for data consistency
- Handle unique constraint violations
- Implement soft deletes where appropriate

## Session Management
- Redis for fast session lookups
- Database for persistent session storage
- Proper session cleanup and expiration
- Device fingerprinting and tracking
- Single vs multi-device mode logic

## Testing Preferences
- Unit tests for services and utilities
- Integration tests for controllers
- Mock external dependencies (Redis, Database)
- Test authentication flows
- Test error scenarios

## Common Patterns to Use
- Injectable services with dependency injection
- Guard classes for authentication
- DTO classes with validation decorators
- Custom exceptions for error handling
- Configuration using ConfigService
- Module exports for service sharing
