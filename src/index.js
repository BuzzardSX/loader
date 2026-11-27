import { performance } from 'node:perf_hooks';
import { stdin, stdout } from 'node:process';
import * as readline from 'node:readline';
import * as readlinePromises from 'node:readline/promises';

const defaultUrl = 'https://etolegko.ru/img/covers/top-50-main.jpg';

const rl = readlinePromises.createInterface({ input: stdin, output: stdout });

const url = await rl.question('Введите URL: ') || defaultUrl;

const n = 10;

const durations = [];

async function loadResource(url, onProgress, onLoaded) {
	try {
		const startTime = performance.now();
		onProgress(startTime);

		const response = await fetch(url);

		let loaded = 0;

		for await (const chunk of response.body) {
			loaded += chunk.byteLength;

			onProgress(performance.now() - startTime);
		}

		onLoaded();

		const endTime = performance.now();

		return { startTime, endTime };
	} catch {
		throw new Error(`Запрос завершился с ошибкой.`);
	}
}

for (let i = 0; i < n; i++) {
	const number = i + 1;

	try {
		const { startTime, endTime } = await loadResource(
			url,
			(duration) => {
				// readline.cursorTo(stdout, 0);
				process.stdout.cursorTo(0);
				process.stdout.clearLine(0);
				// rl.write(`Запрос #${number} выполняется со скоростью ${duration.toFixed()}`);
				// rl.write(`со скоростью ${Math.round(duration)}`);
				process.stdout.write('Запрос #${number} выполняется со скоростью ' + Math.round(duration).toString());
			},
			() => {
				process.stdout.cursorTo(0);
				process.stdout.clearLine(0);
				// readline.cursorTo(stdout, 0);
				// stdout.cursorTo(0);
				// stdout.clearLine(0);
			}
		);
		
		durations.push(endTime - startTime);

		const duration = Math.round(durations[i]);

		rl.write(`Запрос #${number} успешно выполнен за ${duration} мс.\n`);
	} catch {
		rl.write(`Запрос #${number} завершился с ошибкой.`);
	}
}

const avgDuration = Math.round(
	durations.reduce((a, b) => a + b) / durations.length
);

rl.write(`\nСреднее время загрузки: ${avgDuration} мс.\n`);

rl.close();
