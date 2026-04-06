// Basic smoke tests — verify core utility logic without requiring a DB or env
describe('ShieldHer Backend', () => {
  test('environment loads without throwing', () => {
    expect(() => require('dotenv').config()).not.toThrow();
  });

  test('bcryptjs is importable', () => {
    const bcrypt = require('bcryptjs');
    expect(typeof bcrypt.hash).toBe('function');
    expect(typeof bcrypt.compare).toBe('function');
  });

  test('jsonwebtoken is importable', () => {
    const jwt = require('jsonwebtoken');
    const token = jwt.sign({ id: 'test' }, 'secret', { expiresIn: '1h' });
    const decoded = jwt.verify(token, 'secret');
    expect(decoded.id).toBe('test');
  });

  test('express is importable', () => {
    const express = require('express');
    const app = express();
    expect(typeof app.get).toBe('function');
    expect(typeof app.post).toBe('function');
  });
});
