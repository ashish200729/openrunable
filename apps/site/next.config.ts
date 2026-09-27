import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  agentRules: false,
  transpilePackages: ['@openrunable/ui']
};

export default config;
