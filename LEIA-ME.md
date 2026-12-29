# Sede online do Mais Delivery Ibiá

Site com bonecos e conversa ao vivo. Tudo roda em um só projeto na Cloudflare.

## Colocar no ar

1. Crie uma conta em cloudflare.com.
2. No computador, com Node instalado, abra esta pasta e rode `npm install` e depois `npx wrangler deploy`.
3. O endereço aparece no final, terminado em `workers.dev`.

Para usar domínio próprio: Cloudflare, Workers, o projeto, Settings, Domains.

## Chave da equipe

`npx wrangler secret put CHAVE` cria a chave. No site, toque no seu nome, depois em "Sou da equipe". Com ela dá para remover alguém da sede.

## Regras da conversa

- Só quem está na mesma sala vê e ouve.
- Nada é gravado.
- Links, telefones, perfis e palavrões são trocados por pontos.
- Uma mensagem a cada 1,2 segundo.
- Três denúncias de internets diferentes pausam a conversa da pessoa por 10 minutos.
- Cada sede comporta 80 pessoas. Quando enche, abre outra.
