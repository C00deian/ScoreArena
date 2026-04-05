module.exports = {
  apps: [
    {
      name: 'scorewala',
      script: 'npm',
      args: 'run start:prod',
      cwd: __dirname,
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },
  ],
};
