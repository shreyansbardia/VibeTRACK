// Notification Service
class NotificationService {
  constructor() {
    this.permission = 'default';
    this.checkPermission();
  }

  async checkPermission() {
    if (!('Notification' in window)) {
      console.log('This browser does not support notifications');
      return false;
    }
    this.permission = Notification.permission;
    return this.permission === 'granted';
  }

  async requestPermission() {
    if (!('Notification' in window)) {
      return false;
    }

    const permission = await Notification.requestPermission();
    this.permission = permission;
    return permission === 'granted';
  }

  async notify(title, options = {}) {
    if (this.permission !== 'granted') {
      const granted = await this.requestPermission();
      if (!granted) return false;
    }

    const defaultOptions = {
      icon: '/logo192.png',
      badge: '/logo192.png',
      vibrate: [200, 100, 200],
      requireInteraction: false,
      ...options
    };

    try {
      const notification = new Notification(title, defaultOptions);
      
      notification.onclick = () => {
        window.focus();
        notification.close();
        if (options.onClick) options.onClick();
      };

      return notification;
    } catch (error) {
      console.error('Notification error:', error);
      return false;
    }
  }

  // Daily reminder
  scheduleDailyReminder(hour = 9, minute = 0) {
    const now = new Date();
    const scheduledTime = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hour,
      minute,
      0
    );

    if (scheduledTime <= now) {
      scheduledTime.setDate(scheduledTime.getDate() + 1);
    }

    const timeUntilReminder = scheduledTime.getTime() - now.getTime();

    setTimeout(() => {
      this.notify('VibeTrack Reminder 🎯', {
        body: "Don't forget to complete your activities today!",
        tag: 'daily-reminder'
      });
      // Schedule for next day
      this.scheduleDailyReminder(hour, minute);
    }, timeUntilReminder);

    return scheduledTime;
  }

  // Streak milestone notification
  notifyStreak(days) {
    const messages = {
      3: "Amazing! You're on a 3-day streak! 🔥",
      7: "Incredible! One week streak achieved! 🎉",
      14: "Fantastic! Two weeks of consistency! 💪",
      30: "Legendary! 30-day streak unlocked! 🏆",
      60: "Unstoppable! 60-day streak! You're a champion! 🌟",
      100: "PHENOMENAL! 100-day streak! You're an inspiration! 🚀"
    };

    if (messages[days]) {
      this.notify('Streak Milestone!', {
        body: messages[days],
        tag: `streak-${days}`
      });
    }
  }

  // Activity completion notification
  notifyActivityComplete(activityName) {
    this.notify('Activity Completed! ✅', {
      body: `Great job completing "${activityName}"!`,
      tag: 'activity-complete'
    });
  }

  // All activities completed
  notifyAllComplete() {
    this.notify('All Activities Done! 🎉', {
      body: "You've completed all your activities for today! Amazing work!",
      tag: 'all-complete'
    });
  }

  // Challenge update
  notifyChallengeUpdate(challengeName, message) {
    this.notify(`Challenge Update: ${challengeName}`, {
      body: message,
      tag: 'challenge-update'
    });
  }
}

const notificationService = new NotificationService();
export default notificationService;
