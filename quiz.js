import $ from '/res/js/lib/dom.js';

// Load questions from the editable JSON file before enabling the quiz.
let questions = [];
   fetch('./fragen.json')
   .then(response => {
      if (!response.ok) {
         throw new Error('Die Fragen konnten nicht geladen werden.');
      }
      return response.json();
   })
   .then(data => {
      questions = data;
      $('start').disabled = false;
      $('start').textContent = 'Quiz starten';
   })
   .catch(() => {
      $('start').textContent = 'Quiz nicht verfügbar';
      $('load-error').textContent = 'Die Fragen konnten nicht geladen werden. Bitte die Seite über einen Webserver öffnen und erneut laden.';
      $('load-error').hidden = false;
   });

let questionOrder = [];
let current = 0;
let points = 0;
let locked = false;

// Shuffle a copy so each run presents the questions in a different order.
function shuffle(items) {
   const shuffled = [...items];

   for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
   }

   return shuffled;
}

function playTone(success) {
// Play a rising major or falling minor arpeggio as answer feedback.
   const audio = new AudioContext();
   const oscillator = audio.createOscillator();
   const gain = audio.createGain();
   const notes = success
      ? [261.63, 329.63, 392.00, 523.25]
      : [523.25, 392.00, 311.13, 261.63];

   oscillator.type = 'sine';
   notes.forEach((frequency, index) => {
      const start = audio.currentTime + index * 0.13;
      const duration = index === notes.length - 1 ? 0.32 : 0.12;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
   });
   oscillator.connect(gain);
   gain.connect(audio.destination);
   oscillator.start();
   oscillator.stop(audio.currentTime + 0.71);
   oscillator.onended = () => audio.close();
}

// Render text with optional <em> markup while keeping everything else as plain text.
function renderEmphasis(target, text) {
   target.replaceChildren();
   text.split(/<em>(.*?)<\/em>/g).forEach((part, index) => {
      if (index % 2 === 0) {
         target.append(document.createTextNode(part));
      }
      else {
         const emphasis = document.createElement('em');
         emphasis.textContent = part;
         target.append(emphasis);
      }
   });
}

function showQuestion() {
// Render the current question and reset answer feedback.

   const item = questionOrder[current];
// Display the question and shuffle its correct and incorrect answers.
   const answers = shuffle([item.c, ...item.f]);
   item.answers = answers;
   item.correctIndex = answers.indexOf(item.c);
// Render only emphasis markup; treat all other content as text.
   renderEmphasis($('question'), item.q);
   $('progress').textContent = `Frage ${current + 1} von ${questionOrder.length}`;
   $('feedback').textContent = '';
// Keep explanations hidden until the current question has been answered.
   $('explanation').textContent = '';
   $('explanation').hidden = true;
   locked = false;
   $('answers').replaceChildren();

   item.answers.forEach((answer, index) => {
      const button = document.createElement('button');
      button.className = 'answer';
      button.textContent = answer;
      button.addEventListener('click', () => chooseAnswer(index));
      $('answers').append(button);
   });
}

function chooseAnswer(selectedIndex) {
// Mark both the selected answer and the correct answer, then play feedback.

   if (locked) {
      return;
   }

   locked = true;
   const item = questionOrder[current];
   const buttons = [...$('answers').children];
   const success = selectedIndex === item.correctIndex;

   buttons[item.correctIndex].classList.add('correct');
   buttons.forEach(button => {
      button.disabled = true;
   });

   if (success) {
      points += 1;
      $('feedback').textContent = 'Richtig';
   }
   else {
      buttons[selectedIndex].classList.add('wrong');
      $('feedback').textContent = 'Leider falsch.';
   }

// Include the optional explanation with the answered question.
   renderEmphasis($('explanation'), item.e || '');
   $('explanation').hidden = !item.e;

// Add the answered question to the history before advancing.
   const previous = $('question-area').cloneNode(true);
   previous.removeAttribute('id');
   previous.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
   $('previous-question').append(previous);
   $('previous-question').hidden = false;
   current += 1;

   if (current === questionOrder.length) {
      $('question-area').hidden = true;
      $('result').hidden = false;
      $('score').textContent = `Du hast ${points} von ${questionOrder.length} Fragen richtig beantwortet.`;
   }
   else {
      showQuestion();
   }

// Bring the next question or final result into view.
   const target = current === questionOrder.length ? $('result') : $('question-area');
   target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'end',
   });

   playTone(success);
}

// Start a fresh round and reveal the first question.
function startQuiz() {
// Keep the questions in the order defined in the JSON file.
   questionOrder = [...questions];
   current = 0;
   points = 0;
   $('welcome').hidden = true;
   $('result').hidden = true;
   $('previous-question').hidden = true;
   $('previous-question').replaceChildren();
   $('question-area').hidden = false;
   showQuestion();
}

$.onClick($('start'  ))(startQuiz);
$.onClick($('restart'))(startQuiz);
