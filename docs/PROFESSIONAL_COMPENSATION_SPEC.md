# Especificação inicial: remuneração profissional

**Status:** proposta funcional e conceitual; não implementada.  
**Escopo:** modelar remuneração fixa, variável e comissão, com vigência
contratual. Não inclui cálculo de folha, faturamento, repasses ou pagamentos.

## Objetivo

Permitir que uma clínica registre os termos de remuneração acordados com cada
profissional, consulte o histórico de vigências e identifique os componentes
contratuais aplicáveis em uma data. A especificação não autoriza o profissional
a alterar os próprios termos.

## Atores e permissões propostas

- **Owner/admin da clínica:** criar, revisar e encerrar termos de remuneração
  dentro do tenant.
- **Profissional:** consultar os próprios termos vigentes e históricos, sem
  edição.
- **Outros perfis:** sem acesso a remuneração, salvo decisão expressa posterior.

Essas permissões são uma proposta inicial e precisam de validação da matriz de
acesso antes da implementação.

## Modelo conceitual proposto

### Acordo de remuneração

Representa uma versão dos termos acordados com um profissional.

- `id`
- `tenant_id`
- `professional_id` (referência ao profissional/staff)
- `valid_from` (inclusivo)
- `valid_until` (opcional; limite exclusivo)
- `status` (rascunho, vigente, encerrado ou substituído)
- `created_by_user_id`, `created_at`, `updated_at`
- referência opcional ao contrato/documento assinado, mantida conforme política
  de privacidade e retenção documental

Alterações aprovadas devem criar uma nova versão, não sobrescrever os termos
históricos. Recomenda-se impedir períodos vigentes sobrepostos para o mesmo
profissional e tenant, depois da regra de vigência ser aprovada.

### Componentes do acordo

Cada acordo pode ter um ou mais componentes, com tipos:

- **Fixo:** valor acordado por período de pagamento.
- **Variável:** valor condicionado a um evento ou meta contratual.
- **Comissão:** percentual ou valor por unidade associado a uma base definida.

Campos conceituais mínimos:

- `type`
- `amount` ou `rate`, representado como decimal de precisão adequada
- `currency` (inicialmente BRL, se confirmado)
- `period` (quando aplicável ao fixo)
- `trigger` e `calculation_basis` (necessários para variável/comissão)
- limites opcionais (mínimo/máximo), se previstos no contrato
- `description` para a descrição legível do componente

Não se deve inferir ou calcular pagamento a partir desses componentes sem as
regras de negócio aprovadas. Um futuro módulo de apuração deverá guardar cada
resultado calculado como snapshot auditável vinculado ao acordo, período e
eventos de origem.

## Regras funcionais candidatas

1. Um acordo pertence a exatamente um profissional e um tenant.
2. A consulta em uma data seleciona o acordo vigente conforme `[valid_from,
   valid_until)`.
3. Encerrar ou substituir um acordo preserva seus termos e datas anteriores.
4. Componentes variáveis e de comissão precisam de gatilho e base de cálculo
   explicitamente definidos; não existe regra padrão segura.
5. Valores monetários são armazenados em decimal, não em ponto flutuante binário.
6. Criação e mudança de termos devem registrar usuário, horário e auditoria.

## Decisões necessárias antes do desenvolvimento

- O fixo é mensal, por hora, por sessão ou pode variar por profissional?
- Qual evento e período ativam cada remuneração variável?
- Comissão incide sobre valor faturado, recebido, líquido após descontos/impostos
  ou outra base? Como funcionam cancelamentos e estornos?
- Comissão é percentual, valor por atendimento ou ambos? Há faixas, metas,
  tetos ou exceções por serviço?
- Como tratar períodos sobrepostos, alterações retroativas e transição entre
  acordos?
- Quais documentos, evidências de aceite e prazos de retenção são necessários?
- Quem pode aprovar ou corrigir uma apuração futura e como será o trilho de
  auditoria?
- Quais perfis, além de owner/admin e do próprio profissional, podem visualizar
  os termos?
- BRL é a única moeda e quais são as regras de arredondamento?

## Fora do escopo desta etapa

Cadastro de rubricas na API, migration/schema de remuneração, motor de cálculo,
folha, impostos, pagamentos, integração bancária, relatórios financeiros e
interface de administração. Esses itens dependem das decisões acima.
