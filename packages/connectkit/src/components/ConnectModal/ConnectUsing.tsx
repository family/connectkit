import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';

import { useContext } from '../ConnectKit';
import { useWallet } from '../../wallets/useWallets';
import { useHasWalletConnect } from '../../hooks/useConnectors';
import { scansWalletConnectQrCode } from '../../wallets/scansWalletConnectQrCode';

import ConnectWithInjector from './ConnectWithInjector';
import ConnectWithQRCode from './ConnectWithQRCode';

import { contentVariants } from '../Common/Modal';
import Alert from '../Common/Alert';

const states = {
  QRCODE: 'qrcode',
  INJECTOR: 'injector',
};

const ConnectUsing = () => {
  const context = useContext();
  const wallet = useWallet(context.connector.id);
  const hasWalletConnect = useHasWalletConnect();

  // If cannot be scanned, display injector flow, which if extension is not installed will show CTA to install it
  const isQrCode = scansWalletConnectQrCode(wallet, hasWalletConnect);

  const [status, setStatus] = useState(
    isQrCode ? states.QRCODE : states.INJECTOR
  );

  useEffect(() => {
    // if no provider, change to qrcode
    const checkProvider = async () => {
      let provider: unknown;
      try {
        provider = await wallet?.connector.getProvider();
      } catch {
        // The injector flow's connect attempt shows the load failure
        return;
      }
      const isWalletMissing = !provider;
      if (isWalletMissing && hasWalletConnect) {
        setStatus(states.QRCODE);
        setTimeout(context.triggerResize, 10); // delay required here for modal to resize
      }
    };
    if (status === states.INJECTOR) checkProvider();
  }, []);

  if (!wallet) return <Alert>Connector not found {context.connector.id}</Alert>;

  return (
    <AnimatePresence>
      {status === states.QRCODE && (
        <motion.div
          key={states.QRCODE}
          initial={'initial'}
          animate={'animate'}
          exit={'exit'}
          variants={contentVariants}
        >
          <ConnectWithQRCode
            switchConnectMethod={(id?: string) => {
              //if (id) setId(id);
              setStatus(states.INJECTOR);
              setTimeout(context.triggerResize, 10); // delay required here for modal to resize
            }}
          />
        </motion.div>
      )}
      {status === states.INJECTOR && (
        <motion.div
          key={states.INJECTOR}
          initial={'initial'}
          animate={'animate'}
          exit={'exit'}
          variants={contentVariants}
        >
          <ConnectWithInjector
            switchConnectMethod={(id?: string) => {
              //if (id) setId(id);
              setStatus(states.QRCODE);
              setTimeout(context.triggerResize, 10); // delay required here for modal to resize
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ConnectUsing;
