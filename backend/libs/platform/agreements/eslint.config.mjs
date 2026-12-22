import baseConfig, {
  allowAgreementsContracts,
} from '../../../eslint.config.mjs';

export default [...baseConfig, allowAgreementsContracts(['**/*.ts'])];
