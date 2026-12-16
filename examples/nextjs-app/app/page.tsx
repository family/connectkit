'use client';

import {
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
} from 'wagmi';
import { ConnectKitButton } from 'connectkit';

function App() {
  const account = useConnection();
  const connectors = useConnectors();
  const { mutate: connect, status, error } = useConnect();
  const { mutate: disconnect } = useDisconnect();

  return (
    <>
      <div>
        <h2>Account</h2>
        <ConnectKitButton />

        <div>
          status: {account.status}
          <br />
          addresses: {JSON.stringify(account.addresses)}
          <br />
          chainId: {account.chainId}
        </div>

        {account.status === 'connected' && (
          <button type="button" onClick={() => disconnect()}>
            Disconnect
          </button>
        )}
      </div>
      <div>
        <h2>Connect</h2>
        {connectors.map((connector) => (
          <button
            key={connector.uid}
            onClick={() => connect({ connector })}
            type="button"
          >
            {connector.name}
          </button>
        ))}
        <div>{status}</div>
        <div>{error?.message}</div>
      </div>
    </>
  );
}

export default App;
