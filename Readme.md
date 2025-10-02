## How to run central-backend with playwright service

**We have to run this service with API_Monitor for full option**

1. Set .env 3 files
2. Run these command in terminal

- In development, this code is bind-mount and run by CMD nodemon.

  ```bash
  docker compose -f docker-compose.dev.yml up -d --build

  # check service
  docker ps
  ```

- In production, not use bind-mount

  ```bash
  docker compose -f docker-compose.prod.yml up -d --build

  # check service
  docker ps
  ```
