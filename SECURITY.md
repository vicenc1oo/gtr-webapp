# Política de segurança

## Reportar uma vulnerabilidade

Se encontrares uma vulnerabilidade de segurança, não abras um issue público.
Contacta o mantenedor através do email associado ao perfil GitHub ou abre um
*Security Advisory* privado no repositório.

Inclui, se possível: descrição do problema, passos para reproduzir, impacto
potencial e sugestão de correção.

## Dados e privacidade

Este repositório público usa apenas dados fictícios. A aplicação de produção
com dados reais dos ginastas vive num repositório privado separado e nunca deve
ser ligada a este repositório nem à instância de demonstração.

Chaves `service_role`/secret nunca devem ser colocadas no frontend, no
repositório ou em logs. Usa apenas a chave publishable/anon no cliente e mantém
as políticas RLS revistas e testadas (`npm run db:rls:test` contra a demo).
