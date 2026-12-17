import { injected } from 'wagmi/connectors/injected';

/**
 * MetaMask through its injected provider, as in ConnectKit 1.x. Needs no SDK:
 * this is not wagmi's MetaMask SDK connector.
 */
export const metaMask = () => injected({ target: 'metaMask' });
