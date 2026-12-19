# waveform-visualizer - simple waveform-visualizer example

## build

install the latest nodejs (if you haven't already) [nodejs](https://nodejs.org)  

first, use your favorite command line tool and go into the root of this project:

```shell
cd /waveform-visualizer
```

install the dependencies of the waveform-visualizer and build it (the example uses the build that is in the `dist` folder):  

```shell
npm i
npm run build
```

Note: for more instructions about the waveform-visualizer itself check out the [waveform-visualizer README](../../README.md)  

then install the dependencies of the example (client and server) and build both:  

```shell
npm run example-install
npm run example-build
```

Note: the client and the server are two separate packages, if you prefer you can also go into each folder (`examples/simple-waveform/client` and `examples/simple-waveform/server`) and use `npm i` and then `npm run build`

## start the server

go into the server folder and start the server:  

```shell
cd examples/simple-waveform/server
npm run start
```

Note: the server uses the port 35000, to use another port set the `PORT` environment variable

## usage

open the project in your browser:  

`http://127.0.0.1:35000/`

* click the play button to launch the song
* the stop button (you guessed it) stops the song from playing
* click into the waveform to change the song position
* you can adjust the volume using the volume bar at the bottom

check out the `/waveform-visualizer/examples/simple-waveform/client/src/` source code, especially `/client/src/library/visualizer.ts` to get an idea of how you can use the visualizer in your own projects  

* the audio player I used for the demo, is another of my projects and is available on npm too: <https://www.npmjs.com/package/web-audio-api-player>
* the waveform data for the song was generated using another of my projects, the "waveform data generator" and the source code to build create your own data can be found on github: <https://github.com/chrisweb/waveform-data-generator>

## linting

the linting is done via the `npm run lint` command of the main project
