const express = require('express');
const ffmpeg = require('fluent-ffmpeg');
const net = require('net');
const app = express();
const port = 3000;

// Middleware для обработки данных из тела запроса
app.use(express.json());
app.use(express.static('public'));

// Храним настройки потока
let srtSettings = {
    inputPort: 5000,
    outputPort: 6000,
    latency: 400,
    passphrase: 'MARAPHONEUFA',
};

// Функция запуска потока через FFmpeg
function startStream() {
    const { inputPort, outputPort, latency, passphrase } = srtSettings;

    const server = net.createServer((socket) => {
        console.log('Подключен клиент на порту ' + inputPort);

        // Преобразуем входящий поток через FFmpeg
        const ffmpegProcess = ffmpeg()
            .input(socket)
            .inputFormat('srt')  // Указываем, что это поток SRT
            .outputFormat('mpegts') // Формат потока для передачи через SRT
            .outputOptions(
                `-srt_url=srt://localhost:${outputPort}?mode=listener&pkt_size=1316&latency=${latency}&rcvbuf=8388608&sndbuf=8388608&passphrase=${passphrase}`
            )
            .on('start', (commandLine) => {
                console.log('FFmpeg command: ' + commandLine);
            })
            .on('end', () => {
                console.log('FFmpeg поток завершён');
            })
            .on('error', (err) => {
                console.error('Ошибка FFmpeg: ', err);
            });

        ffmpegProcess.pipe(
            net.createConnection({ port: outputPort }, () => {
                console.log(`Подключение к SRT потоку на порту ${outputPort}`);
            })
        );
    });

    server.listen(inputPort, () => {
        console.log(`Сервер слушает на порту ${inputPort}`);
    });
}

// API для обновления настроек
app.post('/update-settings', (req, res) => {
    const { inputPort, outputPort, latency, passphrase } = req.body;
    srtSettings = { inputPort, outputPort, latency, passphrase };

    // Перезапускаем поток с новыми настройками
    startStream();
    res.send({ message: 'Settings updated successfully!', srtSettings });
});

// API для получения текущих настроек
app.get('/settings', (req, res) => {
    res.send({ srtSettings });
});

// Запуск сервера
app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
    startStream();
});
