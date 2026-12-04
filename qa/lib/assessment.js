const { unlockTeacherArea } = require('./browser');

const { loadConst } = require('./extract');

const RESULT_SCORE = '#lessonPlanModal .assessment-score';
const GATE_BUTTON = '#assessmentUnlockButton';
const RESULT_TIMEOUT_MS = 8000;
const HOLD_MARGIN_MS = 400;
const UNLOCK_HOLD_MS = loadConst('ASSESSMENT_UNLOCK_HOLD_MS');
const SCORE_PATTERN = /(\d+) de (\d+) acertos/;

/** Liga ou desliga um interruptor da área do professor (modo avaliação, modo aula...) e fecha a área. */
async function setTeacherSwitch(page, buttonId, wanted) {
  await unlockTeacherArea(page);
  const pressed = (await page.getAttribute(buttonId, 'aria-pressed')) === 'true';
  if (pressed !== wanted) await page.click(buttonId);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}

const setAssessmentMode = (page, wanted) => setTeacherSwitch(page, '#assessmentModeButton', wanted);

// A avaliação terminou quando aparece a tela de "chame o professor" (ou, já liberado, o resultado).
const resultIsVisible = (page) => page.locator(`${GATE_BUTTON}, ${RESULT_SCORE}`).first().isVisible().catch(() => false);

/** Como o professor: segura o botão da tela de "chame o professor" até o resultado aparecer. */
async function unlockResult(page, holdMs = UNLOCK_HOLD_MS + HOLD_MARGIN_MS) {
  await page.waitForSelector(GATE_BUTTON, { state: 'visible', timeout: RESULT_TIMEOUT_MS });
  const box = await page.locator(GATE_BUTTON).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(holdMs);
  await page.mouse.up();
}

/** Espera a tela de resultado e devolve acertos, total e quantas perguntas erradas foram listadas. */
async function readResult(page) {
  await unlockResult(page);
  await page.waitForSelector(RESULT_SCORE, { state: 'visible', timeout: RESULT_TIMEOUT_MS });
  const score = (await page.innerText(RESULT_SCORE)).replace(/\s+/g, ' ');
  const [, hits, total] = SCORE_PATTERN.exec(score) || [null, NaN, NaN];
  const listed = await page.locator('#lessonPlanModal .assessment-missed li').count();
  return { score, hits: Number(hits), total: Number(total), listed };
}

async function closeResult(page) {
  await page.click('#lessonPlanBackButton');
  await page.waitForTimeout(300);
}

module.exports = { RESULT_SCORE, GATE_BUTTON, UNLOCK_HOLD_MS, setTeacherSwitch, setAssessmentMode, resultIsVisible, unlockResult, readResult, closeResult };
