# Regras comerciais (o que o atendimento e o marketing podem afirmar)

> **Status:** ⚠ A CONFIRMAR tudo com o dono na instalação. Enquanto um item estiver marcado,
> o agente de atendimento responde "vou confirmar com o vendedor" e o marketing não usa o dado.
> Esta é a base que o WhatsApp lê: quanto mais completa, menos o bot precisa chamar uma pessoa.

## Pagamento

- À vista: aceita Pix, TED, dinheiro? ⚠ A CONFIRMAR
- Desconto à vista: existe? Quanto? ⚠ A CONFIRMAR (se não houver regra, o bot nunca oferece)
- Cartão de crédito: aceita para entrada? Com juros? ⚠ A CONFIRMAR

## Financiamento

- Bancos parceiros: ⚠ A CONFIRMAR (ex.: Santander, BV, Itaú, Pan, Bradesco)
- Entrada mínima: ⚠ A CONFIRMAR (% do valor)
- Prazo máximo: ⚠ A CONFIRMAR (36, 48, 60 meses?)
- Aprova com restrição no nome? ⚠ A CONFIRMAR. **Nunca prometer aprovação.** O texto padrão é:
  "a gente envia sua ficha para os bancos parceiros e te fala a resposta, geralmente no mesmo dia".
- Dados para simular: nome completo, CPF, data de nascimento, renda, entrada pretendida.
  **O bot não pede CPF pelo WhatsApp.** Ele coleta só nome, renda aproximada e entrada, e passa
  para o vendedor fazer a ficha. ⚠ A CONFIRMAR se o dono prefere outro fluxo.

## Troca

- Aceita carro na troca: sim (Facebook).
- Aceita moto na troca? ⚠ A CONFIRMAR
- Como avalia: o bot pede modelo, ano, km e 4 fotos (frente, traseira, lateral, painel) e passa
  para o vendedor dar o valor. **O bot nunca dá valor de avaliação.**
- Usa tabela FIPE como referência? ⚠ A CONFIRMAR

## Compra de carro (a loja compra à vista)

- Compra carro do cliente mesmo sem troca? ⚠ A CONFIRMAR

## Garantia e documentação

- Garantia: ⚠ A CONFIRMAR (garantia legal de 90 dias de motor e câmbio é o mínimo do CDC para
  produto durável; a loja oferece mais?)
- Transferência inclusa no preço? ⚠ A CONFIRMAR
- Laudo cautelar disponível? ⚠ A CONFIRMAR
- IPVA do ano pago? ⚠ A CONFIRMAR por carro (fica em `estoque/carros.json`)

## Test drive e visita

- Test drive: ⚠ A CONFIRMAR (precisa de CNH e documento; acompanhado?)
- Precisa agendar visita ou é só aparecer? ⚠ A CONFIRMAR
- Entrega em outra cidade: ⚠ A CONFIRMAR

## Reserva

- Faz reserva de carro com sinal? Quanto tempo segura? ⚠ A CONFIRMAR
