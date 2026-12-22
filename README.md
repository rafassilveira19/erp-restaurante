# ERP Restaurante

Sistema de gestão para restaurantes, cafeterias e lanchonetes, pensado a partir da operação real de balcão, cozinha e atendimento.

## Visão do produto

Um painel simples e limpo para o restaurante vender, preparar, fechar conta e fidelizar cliente, com cada módulo em tela própria e gerência separada dos atendentes.

## Módulos

- PDV por estação: Atendimento, Cozinha e Café, cada um só com seus produtos e pedidos.
- Cozinha: fila de preparo com itens marcáveis um a um.
- Mesas e balcão: grade de mesas livres e ocupadas, unir comandas, modo balcão e delivery.
- Cardápio e QR Code: QR geral e por mesa levando só ao cardápio de itens ativos.
- Clientes: cadastro, produtos mais consumidos e feedback por e-mail.
- Clube VIP: cashback com porcentagem definida pelo restaurante, saldo vinculado ao telefone.
- Gerência: insumos, estoque, financeiro e ajustes, separados dos atendentes.

## Requisitos principais

- PDVs separados por estação (Atendimento, Cozinha e Café), abrindo já numa estação, nunca no modo geral.
- Cada PDV com 3 abas: Novo pedido, Pedidos e Finalizados.
- No pedido novo, Aceitar pedido e Finalizar pedido grandes lado a lado.
- Ao finalizar, o pedido some dos ativos daquele PDV e fica só em Finalizados do mesmo PDV.
- QR Code só com cardápio de itens ativos, sem acesso à gestão.
- Produto pausado pode ser lançado pelo atendente no PDV e fica oculto para o cliente.
- Fechamento de conta configurável: balcão, maquininha de crédito ou débito e Pix.
- Pagamento gera notificação ao atendente para conferir e dar baixa.
- Clube VIP com cashback acumulativo e porcentagem definida pelo restaurante.
- Cadastro de cliente com nome, e-mail, CPF e celular, sem duplicar.
- Feedback por e-mail configurável, com nota média e comentários.
- Área de gerência separada, com insumos, estoque e financeiro.

## Como rodar

Requer Node.js 20 ou mais novo.

```bash
npm install
npm run dev
```

Depois abra o endereço que o Vite mostrar no terminal, normalmente http://localhost:5173. No VS Code, abra esta pasta, use o terminal integrado e rode os mesmos comandos.

Para conferir a compilação:

```bash
npm run build
```

## Estado atual

Site inteiro em Vite com TypeScript e dados de exemplo editáveis, salvos no navegador. Telas: PDV por estação, cozinha, pedidos, delivery, mesas e balcão, cardápio, loja do cliente com QR Code de exemplo, clientes e clube VIP, feedbacks, estoque, financeiro, gerência, marca e ajustes.

Limitações honestas desta versão: ainda não tem servidor, banco de dados, login real, integração com iFood, 99Food, Pix ou maquininha, nem envio real de e-mail. O QR Code é um exemplo visual. Isso entra na versão de produto.

## Estrutura

- `src/main.ts` telas e regras
- `src/pdv/data.ts` tipos e dados de exemplo
- `src/style.css` estilos

Usuários da demonstração: Gerente (PIN 1234) e Atendente (PIN 0000). Sem servidor, não é segurança real.

## Acessos

- Operação: `/`
- Gerenciamento: `/gerencia.html` (ou `/#gerencia`)
- Pedidos do cliente: `/pedir.html` (ou `/#pedir`)
