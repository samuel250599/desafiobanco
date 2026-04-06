# Serverest API Test Automation

Framework de automação de testes de API para a API Serverest, implementado com Playwright e TypeScript seguindo boas práticas de engenharia de software.

## Stack Tecnológica

| Tecnologia | Justificativa |
|------------|---------------|
| **TypeScript** | Tipagem estática, autocompletion, refactoring seguro |
| **Playwright** | Suporte nativo a API testing, fixtures, retries, paralelismo, traces |
| **Allure Reporter** | Relatórios visuais detalhados, histórico de execuções, categorização por tags |
| **Faker.js** | Geração de dados dinâmicos para testes |
| **Ajv** | Validação de JSON Schema |

## Estrutura do Projeto

```
serverest-api-tests/
├── src/
│   ├── api/                    # API Clients
│   │   └── users.api.ts        # Encapsula chamadas HTTP para /usuarios
│   ├── clients/
│   │   └── http.client.ts      # HTTP client base com logging e interceptors
│   ├── config/
│   │   └── env.config.ts       # Configuração por ambiente
│   ├── factories/
│   │   └── user.factory.ts     # Test Data Builder para usuários
│   ├── schemas/
│   │   └── user.schema.ts      # JSON Schemas para validação de contrato
│   └── utils/
│       ├── auth.util.ts        # Gerenciamento de autenticação JWT
│       ├── logger.util.ts      # Logger estruturado
│       └── rate-limiter.util.ts # Utilitário para testes de rate limit
├── tests/
│   ├── users/                  # Testes de CRUD de usuários
│   │   ├── create.user.test.ts
│   │   ├── get.user.test.ts
│   │   ├── list.users.test.ts
│   │   ├── update.user.test.ts
│   │   └── delete.user.test.ts
│   ├── auth/                   # Testes de autenticação
│   │   └── auth.test.ts
│   ├── contract/               # Testes de contrato (JSON Schema)
│   │   └── user.contract.test.ts
│   ├── performance/            # Testes de performance/rate limit
│   │   └── rate-limit.test.ts
│   └── concurrency/            # Testes de concorrência
│       └── concurrent.test.ts
├── playwright.config.ts        # Configuração do Playwright
├── package.json
├── tsconfig.json
├── .env.example                # Template de variáveis de ambiente
└── README.md
```

## Setup

### Pré-requisitos

- Node.js 18+ 
- npm ou yarn

### Instalação

```bash
# Clonar o repositório
git clone <repository-url>
cd serverest-api-tests

# Instalar dependências
npm install

# Instalar browsers do Playwright
npx playwright install

# Copiar arquivo de ambiente
cp .env.example .env
```

### Configuração

Edite o arquivo `.env` com as configurações do ambiente:

```env
BASE_URL=https://serverest.dev
ADMIN_EMAIL=teste@example.com
ADMIN_PASSWORD=teste
```

## Execução

### Comandos Disponíveis

```bash
# Executar todos os testes
npm test

# Executar por tag
npm run test:smoke          # Testes de smoke (happy path)
npm run test:regression    # Testes de regressão completos
npm run test:contract      # Testes de contrato
npm run test:auth          # Testes de autenticação
npm run test:performance   # Testes de performance
npm run test:concurrency   # Testes de concorrência

# Executar em paralelo (4 workers)
npm run test:parallel

# Modo interativo com UI
npm run test:ui

# Modo debug
npm run test:debug

# Gerar relatório Allure
npm run report:allure

# Limpar resultados
npm run clean
```

### Execução por Projeto

```bash
# Executar apenas smoke tests
npx playwright test --project=smoke

# Executar regressão
npx playwright test --project=regression

# Executar múltiplos projetos
npx playwright test --project=smoke --project=contract
```

### Filtros por Tag

```bash
# Executar testes específicos por tag
npx playwright test --grep "@smoke"
npx playwright test --grep "@regression"
npx playwright test --grep-invert "@performance"
```

## Estratégia de Testes

### Camadas de Validação

1. **Contrato**: Validação de JSON Schema para garantir integridade da API
2. **Funcional**: Regras de negócio (email único, senha mínima, campos obrigatórios)
3. **Segurança**: Autenticação JWT (token válido, inválido, expirado)
4. **Performance**: Rate limiting, throughput, latência
5. **Concorrência**: Race conditions, operações simultâneas

### Tags de Organização

| Tag | Descrição | Critério |
|-----|-----------|----------|
| `@smoke` | Happy path | Execução rápida, validação básica |
| `@regression` | Cobertura completa | Todos os cenários funcionais |
| `@contract` | JSON Schema | Validação de estrutura de payloads |
| `@auth` | Autenticação | Tokens, login, autorização |
| `@performance` | Performance | Rate limit, carga |
| `@concurrency` | Concorrência | Operações paralelas |

### Princípios

- **Independência**: Cada teste cria e destrói seus dados
- **Isolamento**: Uso de fixtures para injeção de dependência
- **Reutilização**: Factories para geração de dados dinâmicos
- **Clean Code**: Separação por camadas (client, service, test, utils)

## CI/CD

### Pipeline GitHub Actions

O pipeline executa automaticamente em:
- Push para `main` ou `develop`
- Pull Requests

### Jobs

1. **Lint**: Verificação de código
2. **Smoke Tests**: Validação rápida (happy path)
3. **Regression Tests**: Cobertura completa
4. **Contract Tests**: Validação de schemas
5. **Performance Tests**: Rate limiting e latência (apenas main)
6. **Concurrency Tests**: Operações paralelas (apenas main)
7. **Report**: Geração do relatório Allure

### Execução Manual

Via workflow_dispatch, é possível executar tipos específicos de teste:
- all
- smoke
- regression
- contract

### Secrets Necessários

Configure no GitHub:
- `BASE_URL`: URL da API
- `ADMIN_EMAIL`: Email do admin
- `ADMIN_PASSWORD`: Senha do admin

## Relatórios

### Allure Report

```bash
npm run report:allure
```

O relatório inclui:
- Histórico de execuções
- Tendências de falhas
- Categorias por tag
- Detalhes de cada teste
- Logs de requisição/resposta

### HTML Report (Playwright)

```bash
npm run report:html
```

## Boas Práticas Implementadas

### Test Data Builder

```typescript
// Gera usuário válido com dados aleatórios
const userData = UserFactory.createValidUser();

// Gera usuário admin
const adminData = UserFactory.createAdminUser();

// Gera dados inválidos para testes negativos
const invalidData = UserFactory.createUserWithInvalidEmail();
```

### API Client Pattern

```typescript
// Encapsula chamadas HTTP com logging automático
const usersAPI = new UsersAPI(request, baseUrl);

// Métodos tipados
const response = await usersAPI.create(userData);
const user = await usersAPI.getById(id);
await usersAPI.update(id, updateData);
await usersAPI.delete(id);
```

### Validação de Contrato

```typescript
// JSON Schema validation
const { valid, errors } = validateSchema<User>(validators.userResponse, response.data);
expect(valid).toBe(true);
```

### Retry Strategy

```typescript
// Testes intermitentes com retry
const result = await retryWithBackoff(
  () => usersAPI.create(userData),
  { maxRetries: 3, initialDelay: 1000 }
);
```

## Cobertura de Testes

### Users API

| Endpoint | Cenários | Status |
|----------|----------|--------|
| POST /usuarios | Happy path, email duplicado, campos inválidos, campos faltando | ✅ |
| GET /usuarios | Listar todos, paginação, filtros | ✅ |
| GET /usuarios/{id} | Usuário existente, inexistente, ID inválido | ✅ |
| PUT /usuarios/{id} | Atualização completa, parcial, idempotência | ✅ |
| DELETE /usuarios/{id} | Usuário existente, inexistente, idempotência | ✅ |

### Autenticação

| Cenário | Status |
|---------|--------|
| Login com credenciais válidas | ✅ |
| Login com credenciais inválidas | ✅ |
| Login com campos faltando | ✅ |
| Token válido | ✅ |
| Token inválido | ✅ |

### Performance

| Cenário | Status |
|---------|--------|
| Burst de requisições | ✅ |
| Rate limiting | ✅ |
| Throughput | ✅ |
| Concorrência | ✅ |

## Melhorias Futuras

Como QA Sênior, sugiro as seguintes melhorias:

1. **Ambientes Múltiplos**: Configuração para dev, staging, prod
2. **Mock Server**: Testes isolados com MSW ou similar
3. **Data Seeding**: Pré-popular massa de dados para testes complexos
4. **Contract Testing (Pact)**: Para APIs em arquitetura de microserviços
5. **Load Testing**: Integração com k6 ou Artillery para stress tests
6. **Mutation Testing**: Stryker para verificar qualidade dos testes
7. **Dashboard**: Integração com Grafana para métricas em tempo real
8. **Parallel Execution**: Grid de execução com múltiplas máquinas
9. **Test Data Cleanup**: Estratégia mais robusta de limpeza de dados
10. **API Mocking**: Testes offline com dados mockados

## Troubleshooting

### Erro de Conexão

```bash
# Verificar se a API está acessível
curl https://serverest.dev/usuarios
```

### Rate Limit Atingido

Os testes de performance podem atingir o rate limit da API pública. Execute em horários de menor uso ou use ambiente dedicado.

### Dependências

```bash
# Reinstalar dependências
rm -rf node_modules package-lock.json
npm install
```

## Referências

- [Serverest API Docs](https://serverest.dev/)
- [Playwright API Testing](https://playwright.dev/docs/api-testing)
- [Allure Report](https://docs.qameta.io/allure/)
- [Faker.js](https://fakerjs.dev/)

## Licença

MIT