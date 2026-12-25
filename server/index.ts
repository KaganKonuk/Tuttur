import { createApp } from './app';

const PORT = Number(process.env.PORT) || 3001;

createApp({ clientIpHeader: process.env.CLIENT_IP_HEADER?.trim() }).listen(PORT, () => console.log(`TUTTUR server on :${PORT}`));
