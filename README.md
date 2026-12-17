# AUTOPILOT - Seu dinheiro sob controle

Prototipo da ETAPA 1 do sistema de gestao financeira. Funciona no navegador, preserva dados no `localStorage` e nao envia nem executa movimentacoes bancarias.

## Executar

No Windows, execute o arquivo:

```text
abrir-no-chrome.bat
```

Ele inicia um servidor local em `http://127.0.0.1:8080` e abre o projeto no Chrome quando disponível. Se o Chrome não estiver disponível, abre o Edge ou o navegador padrão.

## Testes

Com Node.js instalado:

```powershell
npm test
```

## Funcionalidades da Etapa 1

- Dashboard com saldo, reserva, disponibilidade e saude financeira.
- Cadastro, edicao, exclusao e baixa de contas.
- Filtros por categoria e busca por nome.
- Configuracao da reserva protegida.
- Simulacao de pagamentos com regras locais deterministicas.
- Assistente textual local baseado no contexto informado.
- Persistencia no navegador com dados claramente identificados como locais.

## Limites desta etapa

Nao ha integracao bancaria real, autenticacao de producao, chave de API ou movimentacao financeira. Na proxima etapa, as regras devem ser replicadas e aplicadas no backend com autorizacao explicita do usuario.

## ETAPA 3 - AUTOPILOT AI

O chat usa um backend FastAPI em `http://127.0.0.1:8000`.

1. Configure a chave no ambiente do sistema ou copie `.env.example` para `.env`.
2. Execute `start-ai.bat`.
3. Abra o aplicativo por `abrir-no-chrome.bat`.
4. Use a secao `AUTOPILOT AI`.

Nunca coloque a chave Gemini no HTML, JavaScript ou arquivos versionados. Sem chave ou com o backend indisponivel, o chat permanece operacional em modo local deterministico.

Validar o motor Python:

```powershell
cd backend
python -m unittest test_finance_engine.py
```
