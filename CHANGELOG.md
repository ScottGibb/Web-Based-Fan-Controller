# Changelog

## [2.0.0](https://github.com/ScottGibb/Web-Based-Fan-Controller/compare/v1.1.0...v2.0.0) (2026-12-26)


### ⚠ BREAKING CHANGES

* Replace Flask and its CORS dependency with FastAPI, Pydantic and Uvicorn. Custom runtime integrations must use the new FastAPI application factory and ASGI server. The existing successful HTTP requests, response keys, ports and mock/real CLI entry point are retained; invalid duty cycles now return HTTP 422.

### Features

* **api:** read and update the fan duty cycle with GET and PUT ([47e9cc2](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/47e9cc2dfb962a227d8abf828739e2d8c4c0a2c9))
* migrate backend to FastAPI ([9c9f806](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/9c9f806842f8a7b0e997e6e7b76d75909db1be97))
* read DS18B20 temperature through FastAPI ([6c854e2](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/6c854e2264b985b9afa3d5e0a449e3deabeda8fe))

## [1.1.0](https://github.com/ScottGibb/Web-Based-Fan-Controller/compare/v1.0.0...v1.1.0) (2026-12-23)

### Features

* attempt to fix on latest Pi 4 64 bit OS ([c9b2bad](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/c9b2badc9548c9ff2e57cbeb632a3fea1ee4eb12))
* fully migrate to differenet gpio library ([2b16910](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/2b169103be912eb29b7ab35ccd2efb53a9884597))

### Bug Fixes

* docker 64 bit issue ([529fd4e](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/529fd4e066b20e58626009c521359c4d0c7fe675))
* install the locked uv environment once when building the fan backend ([8ad7e07](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/8ad7e070588811a2db68cb97ebe60132f85cdc88))
* ports ([b077701](https://github.com/ScottGibb/Web-Based-Fan-Controller/commit/b07770163b7f7ffcdc2976832e8603fe8452505e))
