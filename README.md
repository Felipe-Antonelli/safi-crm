# CRM SAFI

CRM próprio da SAFI Corretora de Seguros: clientes, seguros, consórcios, cotações, lembretes e relatórios de faturamento/comissão.

## O que tem

- **Início**: clientes, seguros ativos, consórcios, vendido no mês, comissão que entra no mês, cotações abertas, aniversários da semana, renovações em 30 dias, pendências do dia e gráfico de prêmios.
- **Clientes**: busca por nome, CPF, telefone ou placa. A ficha mostra os seguros (ativo, vence em breve, vencido, renovado, cancelado e data de renovação), os consórcios, as cotações e as anotações de follow-up.
- **Seguros**: filtros por situação e ramo. Botão **Renovar** já preenchido. Cálculo da comissão por forma de pagamento:
  - Cartão de crédito / à vista: 100% da comissão no mês.
  - Boleto ou débito parcelado: a comissão entra em parcelas, mês a mês.
- **Consórcios**: cadastro com administradora, grupo, cota, carta, prazo, parcela e comissão. Situação ativo, contemplado ou cancelado.
- **Cotações**: funil Nova → Cotando → Proposta enviada. Anexa o PDF ou o link da proposta. Envio pelo WhatsApp com mensagem pronta, histórico, próximo contato (follow-up), "Perdida" com motivo e "Fechou!", que já abre o cadastro do seguro ou consórcio.
- **Lembretes**: renovações (60 dias) e vencidos, aniversários (30 dias) com parabéns pelo WhatsApp, retornos de cotação e tarefas.
- **Sininho de avisos**: tarefas e follow-ups do dia, seguros vencendo em até 15 dias e aniversários de hoje e amanhã.
- **Relatórios**: mês a mês (6, 12 ou 24 meses), com comissão gerada e comissão que entrou no caixa, previsão dos próximos meses, carteira por ramo e seguradora, "quem pode comprar mais" e conversão de cotações por origem.
- **Seguradoras**: comissão padrão por seguradora, que vira sugestão no cadastro.
- **Importar planilha**: Excel ou CSV do sistema antigo, com modo simulação e sem duplicar.
- **Configurações**: usuários (login e senha) e troca de senha.

## Rodar localmente

```bash
npm install
npm run dev   # http://localhost:3400
```

Sem `DATABASE_URL`, o CRM usa um Postgres embutido (PGlite) salvo em `.data/`, que serve só para testes. No primeiro acesso, ele pede para criar o usuário administrador.

## Produção (Vercel)

Variáveis de ambiente:

- `DATABASE_URL`: Postgres (por exemplo, Neon pelo Marketplace da Vercel). As tabelas são criadas sozinhas no primeiro acesso.
- `AUTH_SECRET`: texto aleatório longo (`openssl rand -base64 32`).
