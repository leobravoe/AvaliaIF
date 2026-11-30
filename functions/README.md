# Back-end no plano Spark

Não há Cloud Functions. O back-end é o Firestore protegido por [firestore.rules](../firestore.rules), e as operações ficam em [frontend/src/services/operations.ts](../frontend/src/services/operations.ts). Esta pasta fica reservada por compatibilidade com a proposta original. Veja [a arquitetura](../docs/ARQUITETURA.md) e [as decisões](../docs/DECISIONS.md).
