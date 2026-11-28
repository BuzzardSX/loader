import { performance } from 'node:perf_hooks';
import { stdin, stdout } from 'node:process';
import * as readline from 'node:readline/promises';
import { styleText } from 'node:util';

const DEFAULT_URL = 'https://etolegko.ru/img/covers/top-50-main.jpg';
const DEFAULT_NUMBER = 10;
const SPEED_REFRESH_RATE = 0.02;
const SPEED_REFRESH_OFFSET = 2;

const rl = readline.createInterface({ input: stdin, output: stdout });

const url = await rl.question('Введите URL запрашиваемого ресурса: ') || DEFAULT_URL;

async function loadResource(url, onChunkProgress, onFinished) {
	let i = 0;
	let loaded = 0;

	const startTime = performance.now();

	const response = await fetch(url);

	let chunkStartTime = startTime;

	for await (const chunk of response.body) {
		loaded += chunk.byteLength;

		const chunkEndTime = performance.now();

		onChunkProgress(chunk.byteLength, chunkEndTime, chunkStartTime, i++);

		chunkStartTime = chunkEndTime;
	}

	onFinished(loaded, chunkStartTime, startTime);
}

const columns = {
	status: 'Статус',
	speedOrTime: 'Скорость / время'
};

const requestStatuses = {
	waiting: 'Ожидание...',
	loading: 'Выполняется...',
	completed: 'Загрузка завершена',
	error: 'Завершено с ошибкой'
};

const requestStatusToTimeFormatMap = (speedOrTime) => ({
	[requestStatuses.waiting]: '0',
	[requestStatuses.loading]: `${Math.round((speedOrTime / 1_024))} КБ/с`,
	[requestStatuses.completed]: `${Math.round(speedOrTime)} мс`,
	[requestStatuses.error]: 'Нет данных'
});

const mapToTabularData = (requests) => requests.map(
	({ status, speedOrTime, size }) => ({
		[columns.status]: status.padEnd(19),
		[columns.speedOrTime]: requestStatusToTimeFormatMap(speedOrTime)[status].padStart(14),
		size
	})
);

const requests = Array.from({ length: DEFAULT_NUMBER }, () => ({
	status: requestStatuses.waiting,
	speedOrTime: null,
	size: null
}));

console.clear();

for (let i = 0; i < DEFAULT_NUMBER; i++) {
	try {
		await loadResource(
			url,
			(bytes, chunkEndTime, chunkStartTime, j) => {
				requests[i] = {
					status: requestStatuses.loading,
					speedOrTime: bytes / ((chunkEndTime - chunkStartTime) / 1_000),
					size: requests[i].size
				};

				if (j % (1 / SPEED_REFRESH_RATE) == SPEED_REFRESH_OFFSET) {
					console.clear();
					console.table(mapToTabularData(requests), [columns.status, columns.speedOrTime]);
				}
			},
			(loaded, endTime, startTime) => {
				requests[i] = ({
					status: requestStatuses.completed,
					speedOrTime: endTime - startTime,
					size: loaded
				});
			}
		);

		console.clear();
		console.table(mapToTabularData(requests), [columns.status, columns.speedOrTime]);
	} catch {
		requests[i] = {
			status: requestStatuses.error,
			speedOrTime: undefined,
			size: undefined
		};

		console.clear();
		console.table(mapToTabularData(requests), [columns.status, columns.speedOrTime]);
	}
}

rl.close();

const avgDuration = Math.round(
	requests.reduce((a, b) => a + b.speedOrTime, 0) / requests.length
);
const sumSize = (requests.map(r => r.size).reduce((a, b) => a + b) / 1_024).toFixed(2);
const unitSize = (requests[0].size / 1_024).toFixed(2);

console.log(styleText('yellow', `\nСреднее время загрузки: ${avgDuration} мс`));
console.log(styleText('magenta', `Общий объём файлов: ${sumSize} Килобайт (F * N),`));
console.log(styleText('magenta', `где F - размер файла (${unitSize} Килобайт), N - количество запросов\n`));
