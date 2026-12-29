import * as migration_20261122_132532_initial from './20261122_132532_initial';
import * as migration_20261122_132546_check from './20261122_132546_check';
import * as migration_20261122_163405_product_categories from './20261122_163405_product_categories';
import * as migration_20261123_070117_case_sports from './20261123_070117_case_sports';
import * as migration_20261123_103055_robot_details_link from './20261123_103055_robot_details_link';
import * as migration_20261202_182841_product_amr from './20261202_182841_product_amr';
import * as migration_20261229_172651_shop_orders from './20261229_172651_shop_orders';

export const migrations = [
  {
    up: migration_20261122_132532_initial.up,
    down: migration_20261122_132532_initial.down,
    name: '20261122_132532_initial',
  },
  {
    up: migration_20261122_132546_check.up,
    down: migration_20261122_132546_check.down,
    name: '20261122_132546_check',
  },
  {
    up: migration_20261122_163405_product_categories.up,
    down: migration_20261122_163405_product_categories.down,
    name: '20261122_163405_product_categories',
  },
  {
    up: migration_20261123_070117_case_sports.up,
    down: migration_20261123_070117_case_sports.down,
    name: '20261123_070117_case_sports',
  },
  {
    up: migration_20261123_103055_robot_details_link.up,
    down: migration_20261123_103055_robot_details_link.down,
    name: '20261123_103055_robot_details_link',
  },
  {
    up: migration_20261202_182841_product_amr.up,
    down: migration_20261202_182841_product_amr.down,
    name: '20261202_182841_product_amr',
  },
  {
    up: migration_20261229_172651_shop_orders.up,
    down: migration_20261229_172651_shop_orders.down,
    name: '20261229_172651_shop_orders'
  },
];
