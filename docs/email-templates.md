# Templates de email · Equipa GTR

Templates prontos a colar em **Supabase → Authentication → Email Templates**.
Usam a identidade da app (verde SCP, fundo claro) e texto em português.

## Como aplicar

1. Abre o projeto Supabase de produção.
2. **Authentication → Email Templates** → escolhe o template.
3. Cola o **Assunto** e o **HTML** indicados. Guarda.
4. Repete para cada template que uses.

Variáveis do Supabase usadas: `{{ .SiteURL }}`, `{{ .TokenHash }}` e `{{ .Token }}`.
O `{{ .ConfirmationURL }}` só aparece nos fluxos antigos — evita-o em convites e
recuperações, porque filtros como o Outlook SafeLinks o gastam antes do clique.

| Template | Tipo no link | Como a app trata |
|---|---|---|
| **Invite user** | `invite` | `/update-password` com botão **Continuar** → define palavra-passe → entra na app |
| **Reset password** | `recovery` | `/update-password` com botão **Continuar** → define nova palavra-passe → entra na app |
| **Confirm sign up** | — | Não usado (não há registo público); usa `{{ .ConfirmationURL }}` |
| **Magic link or OTP** | — | Não usado pela app; usa `{{ .ConfirmationURL }}` (login automático) |
| **Change email address** | — | Não usado pela app; usa `{{ .ConfirmationURL }}` |
| **Reauthentication** | código | Código de 6 dígitos; a app não tem ecrã para o introduzir |

> **Nota SafeLinks:** qualquer template com `{{ .ConfirmationURL }}` pode ser
> pré-visitado por filtros de email e ficar inválido. Nos fluxos que usas
> (convite e recuperação) os templates abaixo usam `token_hash`, e a app só
> valida depois do clique em **Continuar**.

## Invite user

**Assunto:** `Convite para a Equipa GTR`

```html
<div style="margin:0;padding:24px 12px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;">
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0b6b3a;">Equipa GTR · Sporting CP</p>
        <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#1d2433;">Foi criada uma conta para ti</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#50616c;">Abre o link e define a tua palavra-passe. A conta fica pronta a utilizar de imediato.</p>
        <p style="margin:24px 0;">
          <a href="{{ .SiteURL }}/update-password?token_hash={{ .TokenHash }}&type=invite" style="display:inline-block;background:#0b6b3a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;">Definir palavra-passe</a>
        </p>
        <p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#667085;">Se o botão não funcionar, copia este endereço para o browser:</p>
        <p style="margin:0 0 18px;font-size:12px;line-height:1.6;color:#0b6b3a;word-break:break-all;">{{ .SiteURL }}/update-password?token_hash={{ .TokenHash }}&type=invite</p>
        <p style="margin:0;font-size:11px;line-height:1.6;color:#667085;">O link é de uso único e expira. Se não esperavas este convite, ignora este email.</p>
      </td>
    </tr>
  </table>
</div>
```

**Texto simples:**

```
Foi criada uma conta para ti na Equipa GTR.

Abre este link para definir a palavra-passe:
{{ .SiteURL }}/update-password?token_hash={{ .TokenHash }}&type=invite

O link é de uso único e expira. Se não esperavas este convite, ignora este email.
```

## Reset password

**Assunto:** `Repor palavra-passe · Equipa GTR`

```html
<div style="margin:0;padding:24px 12px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;">
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0b6b3a;">Equipa GTR · Sporting CP</p>
        <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#1d2433;">Repor a palavra-passe</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#50616c;">Recebemos um pedido para repor a palavra-passe da tua conta. Abre o link para escolher uma nova.</p>
        <p style="margin:24px 0;">
          <a href="{{ .SiteURL }}/update-password?token_hash={{ .TokenHash }}&type=recovery" style="display:inline-block;background:#0b6b3a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;">Definir nova palavra-passe</a>
        </p>
        <p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#667085;">Se o botão não funcionar, copia este endereço para o browser:</p>
        <p style="margin:0 0 18px;font-size:12px;line-height:1.6;color:#0b6b3a;word-break:break-all;">{{ .SiteURL }}/update-password?token_hash={{ .TokenHash }}&type=recovery</p>
        <p style="margin:0;font-size:11px;line-height:1.6;color:#667085;">O link é de uso único e expira. Se não pediste a reposição, ignora este email — a palavra-passe atual mantém-se.</p>
      </td>
    </tr>
  </table>
</div>
```

**Texto simples:**

```
Recebemos um pedido para repor a palavra-passe da tua conta na Equipa GTR.

Escolhe uma nova palavra-passe aqui:
{{ .SiteURL }}/update-password?token_hash={{ .TokenHash }}&type=recovery

O link é de uso único e expira. Se não pediste a reposição, ignora este email.
```

## Confirm sign up

Não é usado pela app (não há registo público), mas fica pronto caso atives
signup. Usa o fluxo padrão do Supabase (login automático).

**Assunto:** `Confirma a tua conta · Equipa GTR`

```html
<div style="margin:0;padding:24px 12px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;">
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0b6b3a;">Equipa GTR · Sporting CP</p>
        <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#1d2433;">Confirma a tua conta</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#50616c;">Falta só confirmar o teu email para começar a usar a aplicação.</p>
        <p style="margin:24px 0;">
          <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b6b3a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;">Confirmar conta</a>
        </p>
        <p style="margin:0 0 18px;font-size:12px;line-height:1.6;color:#0b6b3a;word-break:break-all;">{{ .ConfirmationURL }}</p>
        <p style="margin:0;font-size:11px;line-height:1.6;color:#667085;">Se não criaste esta conta, ignora este email.</p>
      </td>
    </tr>
  </table>
</div>
```

**Texto simples:**

```
Confirma o teu email para começar a usar a Equipa GTR:
{{ .ConfirmationURL }}

Se não criaste esta conta, ignora este email.
```

## Magic link or OTP

Não é usado pela app (o login é por email + palavra-passe). Se ativares login
por link, este é o template padrão.

**Assunto:** `O teu link de acesso · Equipa GTR`

```html
<div style="margin:0;padding:24px 12px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;">
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0b6b3a;">Equipa GTR · Sporting CP</p>
        <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#1d2433;">Entrar na aplicação</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#50616c;">Usa o botão abaixo para iniciar sessão. O link é de uso único.</p>
        <p style="margin:24px 0;">
          <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b6b3a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;">Entrar</a>
        </p>
        <p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#667085;">Também podes usar este código:</p>
        <p style="margin:0 0 18px;font-size:26px;font-weight:800;letter-spacing:6px;color:#1d2433;">{{ .Token }}</p>
        <p style="margin:0;font-size:11px;line-height:1.6;color:#667085;">Se não pediste este acesso, ignora este email.</p>
      </td>
    </tr>
  </table>
</div>
```

**Texto simples:**

```
Entra na Equipa GTR com este link (uso único):
{{ .ConfirmationURL }}

Ou usa o código: {{ .Token }}

Se não pediste este acesso, ignora este email.
```

## Change email address

Não é usado pela app (não há alteração de email na ficha). O Supabase envia
uma confirmação para o endereço antigo e/ou novo, conforme a configuração.

**Assunto:** `Confirma o teu novo email · Equipa GTR`

```html
<div style="margin:0;padding:24px 12px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;">
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0b6b3a;">Equipa GTR · Sporting CP</p>
        <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#1d2433;">Confirmar alteração de email</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#50616c;">Foi pedido alterar o email da tua conta. Confirma com o botão abaixo.</p>
        <p style="margin:24px 0;">
          <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b6b3a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;">Confirmar novo email</a>
        </p>
        <p style="margin:0 0 18px;font-size:12px;line-height:1.6;color:#0b6b3a;word-break:break-all;">{{ .ConfirmationURL }}</p>
        <p style="margin:0;font-size:11px;line-height:1.6;color:#667085;">Se não pediste esta alteração, ignora este email e avisa um administrador.</p>
      </td>
    </tr>
  </table>
</div>
```

**Texto simples:**

```
Foi pedido alterar o email da tua conta na Equipa GTR.

Confirma aqui:
{{ .ConfirmationURL }}

Se não pediste esta alteração, ignora este email e avisa um administrador.
```

## Reauthentication

Este template envia um **código de 6 dígitos** (não um link). Só é usado se
ativares *Secure password change* no Supabase. A app atualmente pede a
palavra-passe atual; se mantiveres **Require current password**, este template
raramente é enviado.

**Assunto:** `Código de confirmação · Equipa GTR`

```html
<div style="margin:0;padding:24px 12px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;">
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0b6b3a;">Equipa GTR · Sporting CP</p>
        <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#1d2433;">Código de confirmação</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#50616c;">Usa este código para confirmar a operação pedida na tua conta.</p>
        <p style="margin:22px 0;font-size:32px;font-weight:800;letter-spacing:8px;color:#1d2433;">{{ .Token }}</p>
        <p style="margin:0;font-size:11px;line-height:1.6;color:#667085;">O código expira em poucos minutos. Se não pediste nada, ignora este email.</p>
      </td>
    </tr>
  </table>
</div>
```

**Texto simples:**

```
Código de confirmação da Equipa GTR: {{ .Token }}

Expira em poucos minutos. Se não pediste nada, ignora este email.
```
