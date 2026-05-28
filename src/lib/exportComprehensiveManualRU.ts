import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';

export const exportComprehensiveManualRU = async () => {
  const doc = new Document({
    sections: [{
      properties: {},
      children: [
        // Title
        new Paragraph({
          text: "Полное руководство по HR-системе",
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 }
        }),

        new Paragraph({
          text: "Версия 1.0 - Подробное описание всех функций",
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 }
        }),

        new Paragraph({
          text: new Date().toLocaleDateString('ru-RU'),
          alignment: AlignmentType.CENTER,
          spacing: { after: 800 }
        }),

        // Table of Contents
        new Paragraph({
          text: "Содержание",
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),

        ...generateTableOfContents(),
        ...generateIntroduction(),
        ...generateEmployeeManagement(),
        ...generateWorkSchedules(),
        ...generateAttendance(),
        ...generateLeaveManagement(),
        ...generateOvertime(),
        ...generatePayroll(),
        ...generatePension(),
        ...generateCompensation(),
        ...generateBudget(),
        ...generateFinancialReports(),
        ...generateDocuments(),
        ...generateOrgStructure(),
        ...generateRecruitment(),
        ...generateTasks(),
        ...generateNotifications(),
        ...generateSecurity(),
        ...generateAdditionalFeatures(),
      ]
    }]
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `HR_Система_Полное_Руководство_${new Date().toISOString().split('T')[0]}.docx`);
};

function generateTableOfContents(): Paragraph[] {
  return [
    new Paragraph({ text: "1. Введение", spacing: { after: 100 } }),
    new Paragraph({ text: "2. Управление сотрудниками", spacing: { after: 100 } }),
    new Paragraph({ text: "3. Рабочие графики", spacing: { after: 100 } }),
    new Paragraph({ text: "4. Учёт посещаемости", spacing: { after: 100 } }),
    new Paragraph({ text: "5. Управление отпусками", spacing: { after: 100 } }),
    new Paragraph({ text: "6. Сверхурочная работа", spacing: { after: 100 } }),
    new Paragraph({ text: "7. Система заработной платы", spacing: { after: 100 } }),
    new Paragraph({ text: "8. Пенсионные отчисления", spacing: { after: 100 } }),
    new Paragraph({ text: "9. Компенсации и бонусы", spacing: { after: 100 } }),
    new Paragraph({ text: "10. Планирование бюджета", spacing: { after: 100 } }),
    new Paragraph({ text: "11. Финансовые отчёты", spacing: { after: 100 } }),
    new Paragraph({ text: "12. Управление документами", spacing: { after: 100 } }),
    new Paragraph({ text: "13. Организационная структура", spacing: { after: 100 } }),
    new Paragraph({ text: "14. Рекрутинг", spacing: { after: 100 } }),
    new Paragraph({ text: "15. Управление задачами", spacing: { after: 100 } }),
    new Paragraph({ text: "16. Уведомления", spacing: { after: 100 } }),
    new Paragraph({ text: "17. Безопасность и роли", spacing: { after: 100 } }),
    new Paragraph({ text: "18. Дополнительные функции", spacing: { after: 600 } }),
  ];
}

function generateIntroduction(): Paragraph[] {
  return [
    new Paragraph({
      text: "1. Введение",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "Данное руководство охватывает все функции HR-системы с подробными инструкциями. Система создана для управления персоналом, учёта посещаемости, расчёта заработной платы и автоматизации всех HR-процессов.",
      spacing: { after: 200 }
    }),
    new Paragraph({
      text: "Основные преимущества системы:",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Полное управление базой данных сотрудников", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Автоматический учёт посещаемости", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Контроль отпусков и сверхурочной работы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Автоматический расчёт заработной платы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Финансовая отчётность и планирование бюджета", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Электронная подпись документов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• SMS/Email уведомления", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Визуализация организационной структуры", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Управление рекрутингом и кандидатами", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• AI-ассистент для помощи", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateEmployeeManagement(): Paragraph[] {
  return [
    new Paragraph({
      text: "2. Управление сотрудниками",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "2.1 Регистрация сотрудника",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Только администратор может зарегистрировать нового сотрудника:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите на страницу 'Сотрудники'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Нажмите кнопку 'Новый сотрудник'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Заполните обязательные поля:", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Имя и фамилия", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Личный номер (ID)", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Номер телефона", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Электронная почта", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Должность", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Отдел", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Рабочий график", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Заработная плата", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Роль (Админ/HR/Менеджер/Сотрудник)", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "Пароль (минимум 8 символов)", bullet: { level: 1 }, spacing: { after: 100 } }),
    new Paragraph({ text: "4. Сохраните информацию", bullet: { level: 0 }, spacing: { after: 200 } }),
    
    new Paragraph({
      text: "Автоматические процессы после регистрации:",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Автоматически создаётся учётная запись для авторизации", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• При выборе фиксированного графика автоматически добавляется в рабочий график", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Сотруднику отправляется SMS с паролем и ссылкой для входа", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• При первом входе появляется уведомление о смене пароля", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "2.2 Редактирование профиля сотрудника",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Обновление информации о сотруднике:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите на страницу 'Сотрудники'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Выберите сотрудника из списка", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Нажмите кнопку 'Редактировать'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Измените необходимые поля", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Сохраните изменения", bullet: { level: 0 }, spacing: { after: 200 } }),
    
    new Paragraph({
      text: "Редактируемые поля:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Личная информация (имя, телефон, email)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Служебная информация (должность, отдел)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Рабочий график", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Зарплата и бенефиты", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Фото профиля", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Роль и права доступа", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "2.3 Портал сотрудника",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Каждый сотрудник имеет личный портал, где видит:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Историю и статистику посещаемости", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Баланс отпусков (годовой, медицинский, личный, неоплачиваемый)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Хронологию истории отпусков", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Активные задачи", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Текущие заявки (отпуск, сверхурочные)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Уведомления", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Историю подписанных документов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Раздел избранного для быстрого доступа", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Календарь с выходными днями", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "2.4 Восстановление пароля",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Восстановление пароля возможно через SMS или Email:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. На странице входа нажмите 'Восстановление пароля'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Выберите SMS или Email", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Введите свой email или телефон", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Получите ссылку для восстановления", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Создайте новый пароль", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateWorkSchedules(): Paragraph[] {
  return [
    new Paragraph({
      text: "3. Рабочие графики",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "3.1 Типы графиков",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система поддерживает 4 типа графиков:",
      spacing: { after: 100 }
    }),
    new Paragraph({
      text: "Полный график 1 (Fixed 1):",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Стандартный 8-часовой рабочий день", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Обычно 09:00-18:00", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• 40-часовая рабочая неделя", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• 1-часовой перерыв", bullet: { level: 0 }, spacing: { after: 200 } }),

    new Paragraph({
      text: "Полный график 2 (Fixed 2):",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Альтернативный 8-часовой рабочий день", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Например 10:00-19:00", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• 40-часовая рабочая неделя", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• 1-часовой перерыв", bullet: { level: 0 }, spacing: { after: 200 } }),

    new Paragraph({
      text: "Почасовой график (Hourly):",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Гибкий рабочий день", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Оплата по отработанным часам", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Для временных или проектных сотрудников", bullet: { level: 0 }, spacing: { after: 200 } }),

    new Paragraph({
      text: "Сменный график (Shifts):",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Разные смены в разные дни", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Утренние, дневные, ночные смены", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Для производственных предприятий", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "3.2 Управление графиками",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Создание нового графика:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите в 'Рабочие графики'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Нажмите 'Добавить график'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Выберите сотрудника", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Укажите тип графика", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Установите время начала и конца", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Укажите продолжительность перерыва", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "7. Сохраните график", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "3.3 Шаблоны графиков",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система позволяет создавать шаблоны для быстрого назначения:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Создайте шаблон с настройками", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Назначьте шаблон нескольким сотрудникам", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Изменения в шаблоне автоматически применяются ко всем", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateAttendance(): Paragraph[] {
  return [
    new Paragraph({
      text: "4. Учёт посещаемости",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "4.1 Методы учёта",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система поддерживает несколько методов учёта:",
      spacing: { after: 100 }
    }),
    new Paragraph({
      text: "Мобильное приложение:",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Отметка через смартфон", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• GPS-подтверждение местоположения", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Фото при отметке (опционально)", bullet: { level: 0 }, spacing: { after: 200 } }),

    new Paragraph({
      text: "Турникет:",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Автоматическая синхронизация с турникетами", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Карточный или биометрический доступ", bullet: { level: 0 }, spacing: { after: 200 } }),

    new Paragraph({
      text: "Ручной ввод:",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Администратор или менеджер может вводить данные вручную", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Для исключительных случаев", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "4.2 Контроль опозданий",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система автоматически отслеживает опоздания:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Сравнение времени прихода с графиком", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Автоматическое уведомление менеджеру", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• SMS-уведомление сотруднику (при настройке)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Возможность добавить комментарий к опозданию", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Менеджер может отметить опоздание как уважительное/неуважительное", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "4.3 Аналитика посещаемости",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Доступные отчёты:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Общая статистика посещаемости", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отчёт по опозданиям", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отчёт по ранним уходам", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отчёт по отделам", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Экспорт в Excel", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateLeaveManagement(): Paragraph[] {
  return [
    new Paragraph({
      text: "5. Управление отпусками",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "5.1 Типы отпусков",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система поддерживает следующие типы отпусков:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Годовой оплачиваемый отпуск (24 рабочих дня)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Медицинский отпуск (больничный)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Личный отпуск (по семейным обстоятельствам)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Неоплачиваемый отпуск", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Декретный отпуск", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Учебный отпуск", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "5.2 Подача заявки на отпуск",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Процесс подачи заявки:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Сотрудник переходит в 'Заявки на отпуск'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Нажимает 'Новая заявка'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Выбирает тип отпуска", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Указывает даты начала и окончания", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Указывает замещающего сотрудника", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Добавляет комментарий (при необходимости)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "7. Отправляет заявку", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "5.3 Процесс утверждения",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Заявка проходит следующие этапы:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Утверждение менеджером отдела", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Утверждение HR-отделом", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Автоматическое обновление баланса отпусков", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Уведомление замещающего сотрудника", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Автоматическое обновление статуса в посещаемости", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateOvertime(): Paragraph[] {
  return [
    new Paragraph({
      text: "6. Сверхурочная работа",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "6.1 Типы сверхурочной работы",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система различает следующие типы:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Сверхурочные часы в рабочие дни (коэффициент 1.5x)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Работа в выходные дни (коэффициент 2x)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Работа в праздничные дни (коэффициент 2x)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Ночная работа (коэффициент 1.5x)", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "6.2 Подача заявки на сверхурочные",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Процесс оформления:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите в 'Заявки на сверхурочные'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Нажмите 'Новая заявка'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Выберите сотрудника(ов)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Укажите дату и часы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Укажите причину", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Отправьте на утверждение", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "6.3 Расчёт сверхурочных",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Формула расчёта:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Часовая ставка = Месячная зарплата ÷ (Часов в неделю × 4.33)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Сверхурочные = Часовая ставка × Часы × Коэффициент", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generatePayroll(): Paragraph[] {
  return [
    new Paragraph({
      text: "7. Система заработной платы",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "7.1 Структура заработной платы",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Компоненты расчёта:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Базовая заработная плата", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Бонусы и надбавки", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Сверхурочные выплаты", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Вычеты (налоги, пенсия, бенефиты)", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "7.2 Налоговые расчёты",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система автоматически рассчитывает:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Пенсионные отчисления: 2% (работник)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Подоходный налог: 20%", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Порядок: сначала пенсия, затем налог", bullet: { level: 0 }, spacing: { after: 200 } }),

    new Paragraph({
      text: "Исключения по возрасту:",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Мужчины старше 65 лет - без пенсионных отчислений", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Женщины старше 60 лет - без пенсионных отчислений", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "7.3 Процесс расчёта зарплаты",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Ежемесячный расчёт:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите в раздел 'Заработная плата'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Выберите месяц расчёта", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Нажмите 'Рассчитать зарплату'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Система автоматически учитывает:", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "   - Отработанные дни и часы", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "   - Отпуска и больничные", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "   - Сверхурочные часы", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "   - Бонусы и вычеты", bullet: { level: 1 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Проверьте и утвердите расчёт", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Экспортируйте для оплаты", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generatePension(): Paragraph[] {
  return [
    new Paragraph({
      text: "8. Пенсионные отчисления",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "8.1 Пенсионная система Грузии",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Обязательные пенсионные отчисления:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• 2% от зарплаты работника", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• 2% от работодателя", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• 2% от государства", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "8.2 Управление пенсионными выплатами",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система автоматически:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Рассчитывает пенсионные отчисления", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Учитывает возрастные исключения", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Формирует отчёты для пенсионного агентства", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Ведёт историю выплат по каждому сотруднику", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateCompensation(): Paragraph[] {
  return [
    new Paragraph({
      text: "9. Компенсации и бонусы",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "9.1 Типы бонусов",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Доступные типы:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Разовый бонус", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Премия за результаты", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Годовой бонус", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Проектный бонус", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "9.2 Назначение бонуса",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Процесс назначения:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите в 'Компенсации'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Нажмите 'Добавить бонус'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Выберите сотрудника", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Укажите тип и сумму бонуса", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Добавьте причину", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Укажите дату выплаты", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "7. Отправьте на утверждение", bullet: { level: 0 }, spacing: { after: 200 } }),

    new Paragraph({
      text: "Налогообложение бонусов:",
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({ text: "• Бонусы облагаются подоходным налогом", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Пенсионные отчисления также применяются", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateBudget(): Paragraph[] {
  return [
    new Paragraph({
      text: "10. Планирование бюджета",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "10.1 Создание бюджетного плана",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Процесс планирования:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите в 'Планирование бюджета'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Выберите фискальный год", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Добавьте категории расходов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Укажите планируемые суммы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Распределите по кварталам/месяцам", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Утвердите бюджет", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "10.2 Категории бюджета",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Стандартные категории:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Заработная плата", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Бонусы и компенсации", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Обучение и развитие", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Рекрутинг", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Бенефиты", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Командировки", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "10.3 Контроль исполнения",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система отслеживает:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Фактические расходы vs план", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отклонения по категориям", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Прогноз до конца периода", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Уведомления при превышении лимитов", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateFinancialReports(): Paragraph[] {
  return [
    new Paragraph({
      text: "11. Финансовые отчёты",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "11.1 Типы отчётов",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Доступные финансовые отчёты:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Отчёт по рабочему времени", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Сравнение план/факт", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отчёт по сверхурочным", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отчёт по работе в выходные", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отчёт по праздничным дням", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Полный финансовый отчёт", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "11.2 Экспорт отчётов",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Форматы экспорта:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Excel (XLSX)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• PDF", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Печать", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateDocuments(): Paragraph[] {
  return [
    new Paragraph({
      text: "12. Управление документами",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "12.1 Типы документов",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система поддерживает:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Трудовые договоры", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Приказы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Справки", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Политики и процедуры", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Персональные документы", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "12.2 Электронная подпись",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Процесс подписания:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Документ создаётся или загружается", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Назначаются подписанты", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Сотрудники получают уведомление", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Сотрудник просматривает и подписывает", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Документ сохраняется с подписью", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "12.3 Шаблоны документов",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Возможности шаблонов:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Создание шаблонов договоров", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Автозаполнение данных сотрудника", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Версионирование шаблонов", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateOrgStructure(): Paragraph[] {
  return [
    new Paragraph({
      text: "13. Организационная структура",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "13.1 Управление отделами",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Функции управления:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Создание и редактирование отделов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Назначение руководителей", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Иерархия отделов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Бюджет отдела", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "13.2 Управление должностями",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Функции:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Создание должностей", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Описание должностных обязанностей", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Грейды и уровни", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Зарплатные вилки", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "13.3 Организационная диаграмма",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Визуализация:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Интерактивная диаграмма структуры", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Фильтрация по отделам", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Экспорт в PDF/PNG", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateRecruitment(): Paragraph[] {
  return [
    new Paragraph({
      text: "14. Рекрутинг",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "14.1 Управление вакансиями",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Создание вакансии:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите в раздел 'Вакансии'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Нажмите 'Новая вакансия'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Заполните описание должности", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Укажите требования", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Установите зарплатную вилку", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Опубликуйте вакансию", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "14.2 Управление кандидатами",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Функции:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• База данных кандидатов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Загрузка и анализ резюме", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• AI-оценка соответствия", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Статусы кандидатов (новый, интервью, оффер, отказ)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• История коммуникаций", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "14.3 AI-анализ резюме",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Возможности AI:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Автоматический анализ резюме", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Оценка соответствия требованиям вакансии", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Рекомендации по кандидатам", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Ранжирование по релевантности", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateTasks(): Paragraph[] {
  return [
    new Paragraph({
      text: "15. Управление задачами",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "15.1 Создание задач",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Процесс:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "1. Перейдите в 'Задачи'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "2. Нажмите 'Новая задача'", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "3. Укажите название и описание", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "4. Назначьте исполнителя", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "5. Установите срок выполнения", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "6. Установите приоритет", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "15.2 Статусы задач",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Доступные статусы:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Новая", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• В работе", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• На проверке", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Выполнена", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Отменена", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateNotifications(): Paragraph[] {
  return [
    new Paragraph({
      text: "16. Уведомления",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "16.1 Типы уведомлений",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система отправляет уведомления:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• SMS-уведомления", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Email-уведомления", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Push-уведомления в системе", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "16.2 Триггеры уведомлений",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Автоматические уведомления при:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Регистрации нового сотрудника (пароль)", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Опоздании сотрудника", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Новой заявке на отпуск", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Утверждении/отклонении заявки", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Новом документе для подписи", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Истечении срока договора", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Назначении задачи", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Дне рождения коллеги", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateSecurity(): Paragraph[] {
  return [
    new Paragraph({
      text: "17. Безопасность и роли",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "17.1 Системные роли",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Предустановленные роли:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Администратор - полный доступ ко всем функциям", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• HR - управление персоналом, отпусками, документами", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Менеджер - управление своим отделом и сотрудниками", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Сотрудник - личный портал и базовые функции", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "17.2 Настраиваемые роли",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Возможности:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Создание пользовательских ролей", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Гранулярное управление правами", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Включение/отключение модулей", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "17.3 Политика паролей",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Требования к паролям:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Минимум 8 символов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Заглавные и строчные буквы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Цифры и специальные символы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Смена пароля каждые 90 дней", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• История паролей (нельзя повторять)", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "17.4 Аудит и логирование",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Система ведёт журнал:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Всех входов в систему", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Изменений данных", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Действий администраторов", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• IP-адресов и устройств", bullet: { level: 0 }, spacing: { after: 400 } }),
  ];
}

function generateAdditionalFeatures(): Paragraph[] {
  return [
    new Paragraph({
      text: "18. Дополнительные функции",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }),
    new Paragraph({
      text: "18.1 AI-ассистент",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Возможности ассистента:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Ответы на вопросы о системе", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Помощь в навигации", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Объяснение функций", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Рекомендации по действиям", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "18.2 Мобильное приложение",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Функции мобильного приложения:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Отметка посещаемости", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• GPS-подтверждение", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Просмотр графика", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Подача заявок", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Push-уведомления", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "18.3 Интеграции",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Поддерживаемые интеграции:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Турникеты и системы контроля доступа", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• SMS-шлюзы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Email-сервисы", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Банковские системы (экспорт)", bullet: { level: 0 }, spacing: { after: 300 } }),

    new Paragraph({
      text: "18.4 Видеоуроки",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 100 }
    }),
    new Paragraph({
      text: "Обучающие материалы:",
      spacing: { after: 100 }
    }),
    new Paragraph({ text: "• Видеоуроки по каждому модулю", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• Интерактивные гайды", bullet: { level: 0 }, spacing: { after: 50 } }),
    new Paragraph({ text: "• FAQ и база знаний", bullet: { level: 0 }, spacing: { after: 300 } }),

    // Footer
    new Paragraph({
      text: "---",
      alignment: AlignmentType.CENTER,
      spacing: { before: 600, after: 200 }
    }),
    new Paragraph({
      text: "HR-Система - Полное руководство пользователя",
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 }
    }),
    new Paragraph({
      text: "© 2024 Все права защищены",
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 }
    }),
    new Paragraph({
      text: "Техническая поддержка: support@talentos.ge",
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 }
    }),
  ];
}
