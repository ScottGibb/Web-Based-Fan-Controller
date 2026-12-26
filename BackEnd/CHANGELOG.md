# Changelog

## [1.0.0](https://github.com/ScottGibb/Web-Based-Fan-Controller/compare/backend-v0.1.0...backend-v1.0.0) (2026-12-26)


### ⚠ BREAKING CHANGES

* Replace Flask and its CORS dependency with FastAPI, Pydantic and Uvicorn. Custom runtime integrations must use the new FastAPI application factory and ASGI server. The existing successful HTTP requests, response keys, ports and mock/real CLI entry point are retained; invalid duty cycles now return HTTP 422.

### Features

* **api:** read and update the fan duty cycle with GET and PUT ([47e9cc2](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/47e9cc2dfb962a227d8abf828739e2d8c4c0a2c9))
* **backend:** expose version metadata endpoint ([7207a58](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/7207a58ffce6a382de23e8acbc3e542ce11a22c0))
* migrate backend to FastAPI ([9c9f806](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/9c9f806842f8a7b0e997e6e7b76d75909db1be97))
* read DS18B20 temperature through FastAPI ([6c854e2](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/6c854e2264b985b9afa3d5e0a449e3deabeda8fe))

## Changelog

Component release history starts here. For earlier combined releases, see the
[root changelog](../CHANGELOG.md).
