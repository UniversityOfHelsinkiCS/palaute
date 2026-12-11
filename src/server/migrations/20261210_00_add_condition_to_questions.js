const { JSONB } = require('sequelize')

module.exports = {
  up: async queryInterface => {
    await queryInterface.addColumn('questions', 'condition', { type: JSONB, allowNull: true })
  },
  down: async queryInterface => {
    await queryInterface.removeColumn('questions', 'condition')
  },
}
