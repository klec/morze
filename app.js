document.addEventListener('DOMContentLoaded', () => {
    const morseIndicator = document.getElementById('morse-indicator');
    const morseCodeDisplay = document.getElementById('morse-code-display');
    const optionsContainer = document.getElementById('options-container');
    const startBtn = document.getElementById('start-btn');
    const feedback = document.getElementById('feedback');
    const speedSlider = document.getElementById('speed-slider');
    const speedValue = document.getElementById('speed-value');
    const stageRadios = document.querySelectorAll('input[name="stage"]');
    const showCodeToggle = document.getElementById('show-code-toggle');
    const soundToggle = document.getElementById('sound-toggle');

    const morseCodeMap = {
        'А': '.-', 'Б': '-...', 'В': '.--', 'Г': '--.', 'Д': '-..', 'Е': '.', 'Ж': '...-',
        'З': '--..', 'И': '..', 'Й': '.---', 'К': '-.-', 'Л': '.-..', 'М': '--', 'Н': '-.',
        'О': '---', 'П': '.--.', 'Р': '.-.', 'С': '...', 'Т': '-', 'У': '..-', 'Ф': '..-.',
        'Х': '....', 'Ц': '-.-.', 'Ч': '---.', 'Ш': '----', 'Щ': '--.-', 'Ь': '-..-',
        'Ы': '-.--', 'Э': '..-..', 'Ю': '..--', 'Я': '.-.-'
    };

    const dictionary = [
        'ТОКАРЬ', 'МОСТИК', 'ВЕНОК', 'БРАТЬ', 'КЛАРА', 'ПОПЕЙ', 'ВИТОК', 'ВОСТОК',
        'ВИЛКА', 'ПОРОК', 'КОЙКА', 'РОКЕР', 'ПОМОЙ', 'ПОКОЙ', 'БОРИС', 'ПОРОГ'
    ];

    const alphabet = [...new Set(dictionary.join(''))];
    const twoLetterPrefixes = [...new Set(dictionary.map(word => word.substring(0, 2)))];

    let currentAnswer = '';
    let audioContext;
    let isPlaying = false;
    let currentStage = 1;
    let showCodeTimeoutId = null;

    const BASE_DOT_DURATION = 150; // ms
    let currentSpeed = 1;

    function getDurations() {
        const dot = BASE_DOT_DURATION / currentSpeed;
        return {
            dot: dot,
            dash: dot * 3,
            symbolGap: dot,
            letterGap: dot * 3,
        };
    }

    function initAudio() {
        if (!audioContext) {
            try {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) {
                console.error('Web Audio API is not supported in this browser');
                alert('Ваш браузер не поддерживает Web Audio API, необходимый для воспроизведения звука.');
            }
        }
    }

    function playTone(duration) {
        if (!soundToggle.checked || !audioContext) return;
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.6, audioContext.currentTime + 0.005);
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.type = 'square';
        oscillator.frequency.value = 750;
        oscillator.start(audioContext.currentTime);
        gainNode.gain.setValueAtTime(gainNode.gain.value, audioContext.currentTime + duration / 1000 - 0.01);
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + duration / 1000);
        oscillator.stop(audioContext.currentTime + duration / 1000);
    }

    function playMorse(morse) {
        return new Promise(resolve => {
            const durations = getDurations();
            let time = 0;
            for (const symbol of morse) {
                if (symbol === '.') {
                    setTimeout(() => {
                        morseIndicator.classList.add('active');
                        playTone(durations.dot);
                    }, time);
                    setTimeout(() => morseIndicator.classList.remove('active'), time + durations.dot);
                    time += durations.dot + durations.symbolGap;
                } else if (symbol === '-') {
                    setTimeout(() => {
                        morseIndicator.classList.add('active');
                        playTone(durations.dash);
                    }, time);
                    setTimeout(() => morseIndicator.classList.remove('active'), time + durations.dash);
                    time += durations.dash + durations.symbolGap;
                }
            }
            setTimeout(resolve, time);
        });
    }

    async function playSequence(text) {
        isPlaying = true;
        startBtn.disabled = true;
        document.querySelectorAll('.option-btn').forEach(btn => btn.disabled = true);
        const durations = getDurations();
        for (const letter of text) {
            const morse = morseCodeMap[letter.toUpperCase()];
            if (morse) {
                await playMorse(morse);
                await new Promise(resolve => setTimeout(resolve, durations.letterGap));
            }
        }
        isPlaying = false;
        startBtn.disabled = false;
        if (!feedback.textContent) {
             document.querySelectorAll('.option-btn').forEach(btn => btn.disabled = false);
        }
    }

    function getShuffledOptions(correctAnswer, sourceArray, count = 4) {
        const options = new Set([correctAnswer]);
        while (options.size < count && options.size < sourceArray.length) {
            const randomItem = sourceArray[Math.floor(Math.random() * sourceArray.length)];
            options.add(randomItem);
        }
        return Array.from(options).sort(() => Math.random() - 0.5);
    }

    function displayOptions(options) {
        optionsContainer.innerHTML = '';
        options.forEach(item => {
            const button = document.createElement('button');
            button.classList.add('option-btn');
            button.dataset.answer = item;
            button.textContent = item;
            button.addEventListener('click', handleOptionClick);
            optionsContainer.appendChild(button);
        });
    }

    function handleOptionClick(event) {
        if (isPlaying) return;
        if (showCodeTimeoutId) {
            clearTimeout(showCodeTimeoutId);
            showCodeTimeoutId = null;
        }
        const button = event.target.closest('.option-btn');
        if (!button) return;
        const selectedAnswer = button.dataset.answer;
        feedback.classList.remove('correct', 'incorrect');
        document.querySelectorAll('.option-btn').forEach(btn => {
            btn.disabled = true;
        });
        if (selectedAnswer === currentAnswer) {
            feedback.textContent = 'Правильно!';
            feedback.classList.add('correct');
            button.style.borderColor = '#28a745';
            setTimeout(startRound, 500);
        } else {
            feedback.textContent = `Неверно. Ответ: ${currentAnswer}`;
            feedback.classList.add('incorrect');
            document.querySelectorAll('.option-btn').forEach(btn => {
                if (btn.dataset.answer === currentAnswer) {
                    btn.style.borderColor = '#28a745';
                } else if (btn.dataset.answer === selectedAnswer) {
                    btn.style.borderColor = '#dc3545';
                }
            });
            startBtn.textContent = 'Следующее';
            startBtn.disabled = false;
        }
    }

    async function startRound() {
        feedback.textContent = '';
        morseCodeDisplay.textContent = '';
        if (showCodeTimeoutId) {
            clearTimeout(showCodeTimeoutId);
            showCodeTimeoutId = null;
        }
        let optionsSource;
        let playText;
        if (currentStage === 1) {
            currentAnswer = alphabet[Math.floor(Math.random() * alphabet.length)];
            optionsSource = alphabet;
            playText = currentAnswer;
            startBtn.textContent = 'Повторить букву';
        } else if (currentStage === 2) {
            currentAnswer = twoLetterPrefixes[Math.floor(Math.random() * twoLetterPrefixes.length)];
            optionsSource = twoLetterPrefixes;
            playText = currentAnswer;
            startBtn.textContent = 'Повторить буквы';
        } else {
            currentAnswer = dictionary[Math.floor(Math.random() * dictionary.length)];
            optionsSource = dictionary;
            playText = currentAnswer;
            startBtn.textContent = 'Повторить слово';
        }
        const options = getShuffledOptions(currentAnswer, optionsSource);
        displayOptions(options);
        await playSequence(playText);
        if (currentStage === 1 && !feedback.textContent) {
            showCodeTimeoutId = setTimeout(() => {
                if (showCodeToggle.checked) {
                    document.querySelectorAll('.option-btn').forEach(button => {
                        const letter = button.dataset.answer;
                        const morseCode = morseCodeMap[letter];
                        button.innerHTML = `${letter}<br><span class="morse-code-in-btn">${morseCode}</span>`;
                    });
                }
                showCodeTimeoutId = null;
            }, 2000);
        }
    }

    function setupNewGame() {
        if (showCodeTimeoutId) {
            clearTimeout(showCodeTimeoutId);
            showCodeTimeoutId = null;
        }
        startBtn.textContent = 'Начать';
        startBtn.disabled = false;
        feedback.textContent = '';
        morseCodeDisplay.textContent = '';
        optionsContainer.innerHTML = '';
        showCodeToggle.disabled = (currentStage !== 1);
    }

    speedSlider.addEventListener('input', (event) => {
        currentSpeed = parseFloat(event.target.value);
        speedValue.textContent = `${currentSpeed.toFixed(1)}x`;
    });

    stageRadios.forEach(radio => {
        radio.addEventListener('change', (event) => {
            currentStage = parseInt(event.target.value, 10);
            setupNewGame();
        });
    });

    startBtn.addEventListener('click', () => {
        if (isPlaying) return;
        if (!audioContext) {
            initAudio();
        }
        if (startBtn.textContent.startsWith('Повторить')) {
            playSequence(currentAnswer);
        } else {
            startRound();
        }
    });

    showCodeToggle.addEventListener('change', setupNewGame);

    setupNewGame();
});