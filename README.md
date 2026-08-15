# TimeBridge

Desktop SaaS que conecta o planejamento no Google Calendar à execução e ao registro de horas no ClickUp.

## Estrutura

- `apps/backend`: Spring Boot + PostgreSQL + Redis
- `apps/frontend`: Next.js, a interface compartilhada entre web e desktop
- `apps/desktop`: Electron e integrações nativas do sistema operacional
- `docker-compose.yml`: infraestrutura local completa

## Desenvolvimento local

1. Duplique `.env.example` e renomeie a cópia para `.env`. Ajuste as variáveis necessárias.
2. Acesse o direório `apps/backend` e instale as dependências em `apps/backend` usando `./mvn install`
3. Ainda em `apps/backend`, execute o comando `docker compose up --build`.
4. Acesse o direório `apps/frontend` e instale as dependências usando `npm install`
5. Ainda em `apps/frontend`, execute o comando `npm run build`.
6. Acesse o direório `apps/desktop` e instale as dependências usando `npm install`
7. Ainda em `apps/desktop`, execute o comando `npm run build`.

Para finalizar, ainda em `apps/desktop`, execute `npm run dev.

O health check da API fica em `http://localhost:7077/actuator/health`.
